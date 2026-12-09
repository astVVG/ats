import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useLogin } from "@/features/auth/hooks/useLogin";
import { getProblemDetail } from "@/shared/api/errors";
import { FieldError } from "@/shared/components/FieldError";
import { ThemeToggle } from "@/shared/components/ThemeToggle";
import { applyFieldErrors } from "@/shared/lib/field-errors";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Ingresa tu correo")
    .pipe(z.email("Ingresa un correo válido")),
  password: z
    .string()
    .min(1, "Ingresa tu contraseña")
    .max(128, "La contraseña admite como máximo 128 caracteres"),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type LoginField = keyof LoginFormValues;

const LOGIN_FIELDS: readonly LoginField[] = ["email", "password"];

export function LoginPage() {
  const loginMutation = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await loginMutation.mutateAsync(values);
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const problem = getProblemDetail(error);
      if (status === 401) {
        setFormError("Correo o contraseña incorrectos");
      } else if (status === 400 && problem?.errors?.length) {
        // Errors for fields this form does not have are not shown.
        applyFieldErrors(problem.errors, LOGIN_FIELDS, setError);
      } else {
        setFormError(
          "No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.",
        );
      }
    }
  });

  const isSubmitting = loginMutation.isPending;

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4">
      <ThemeToggle className="absolute top-4 right-4" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold">Iniciar sesión</h1>
          </CardTitle>
          <CardDescription>Mini ATS</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            {formError && (
              <Alert variant="destructive">
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="login-email">Correo</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={
                  errors.email ? "login-email-error" : undefined
                }
                {...register("email")}
              />
              <FieldError
                id="login-email-error"
                message={errors.email?.message}
                show={Boolean(errors.email)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">Contraseña</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="pr-10"
                  aria-invalid={errors.password ? true : undefined}
                  aria-describedby={
                    errors.password ? "login-password-error" : undefined
                  }
                  {...register("password")}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-0 right-0 text-muted-foreground"
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  aria-controls="login-password"
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" />
                  ) : (
                    <Eye aria-hidden="true" />
                  )}
                </Button>
              </div>
              <FieldError
                id="login-password-error"
                message={errors.password?.message}
                show={Boolean(errors.password)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Iniciando sesión…" : "Iniciar sesión"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
