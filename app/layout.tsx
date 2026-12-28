import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agente Académico | Aprende, practica y certifica",
  description: "Espacio académico para organizar cursos gratuitos, aprender con IA y registrar credenciales verificables.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
