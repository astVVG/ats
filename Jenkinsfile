// CI and deployment of the test branch: builds, tests, then redeploys with Docker Compose.
// The prod pipeline arrives in Stage 6.
pipeline {
    agent any

    options {
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    environment {
        CI = 'true'
        HUSKY = '0'
        COMPOSE_PROJECT_NAME = 'ats-test'
        COMPOSE_FILE = 'docker-compose.yml'
        APP_TAG = 'test'
        // Secret file with the content of .env.example filled in; never printed.
        ENV_FILE = credentials('ats-test-env')
    }

    stages {
        stage('Tooling check') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                sh '''
                    if ! java -version 2>&1 | head -n 1 | grep -Eq 'version "21[."]'; then
                        echo "JDK 21 is required. Found:"
                        java -version
                        exit 1
                    fi
                    case "$(node -v)" in
                        v24*) ;;
                        *) echo "Node 24 is required. Found: $(node -v)"; exit 1 ;;
                    esac
                    java -version
                    node -v
                    npm -v
                    docker version
                '''
            }
        }

        stage('Backend') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                dir('backend') {
                    sh './mvnw -B verify'
                }
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'backend/target/surefire-reports/*.xml'
                }
            }
        }

        stage('Frontend') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                dir('frontend') {
                    sh 'npm ci'
                    sh 'npm run lint'
                    sh 'npm run test'
                    sh 'npm run build'
                }
            }
        }

        stage('Stop services') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                // Never -v: the MySQL and resume volumes must survive every deployment.
                sh 'docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} down || true'
            }
        }

        stage('Remove old images') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                sh '''
                    compose() { docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} "$@"; }
                    for image in $(compose config --images | grep '^ats-' || true); do
                        docker rmi "$image" || true
                    done
                '''
            }
        }

        stage('Build images') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                sh 'docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} build --no-cache'
            }
        }

        stage('Start services') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                sh 'docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} up -d --force-recreate'
            }
        }

        stage('Verify deployment') {
            when { expression { !env.BRANCH_NAME || env.BRANCH_NAME == 'test' } }
            steps {
                sh '''
                    compose() { docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} "$@"; }
                    PORT=$(grep -E '^FRONTEND_PORT=' "$ENV_FILE" | tail -n 1 | cut -d= -f2 | tr -d '\r')
                    PORT=${PORT:-8081}
                    ok=0
                    for i in $(seq 1 36); do
                        health=$(compose ps backend --format '{{.Health}}' || true)
                        code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${PORT}/" || true)
                        if [ "$health" = "healthy" ] && [ "$code" = "200" ]; then
                            ok=1
                            break
                        fi
                        echo "Waiting (${i}/36): backend=${health:-n/a} frontend=${code}"
                        sleep 5
                    done
                    if [ "$ok" != "1" ]; then
                        echo "The deployment was not healthy after 3 minutes. Last backend logs:"
                        compose logs --tail 100 backend || true
                        exit 1
                    fi
                    echo "Backend healthy and frontend answers 200 on port ${PORT}"
                '''
            }
        }
    }

    post {
        success {
            echo 'Test branch deployed successfully.'
        }
        failure {
            echo 'Pipeline failed. Service status and recent logs:'
            sh 'docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} ps || true'
            sh 'docker compose -p ${COMPOSE_PROJECT_NAME} -f ${COMPOSE_FILE} --env-file ${ENV_FILE} logs --tail 80 || true'
        }
    }
}
