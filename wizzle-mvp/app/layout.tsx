import "./globals.css";

export const metadata = {
  title: "Wizzle — Wisselschema Generator",
  description: "Wisselschema-generator voor hockey, voetbal en meer."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>
        <div className="container">{children}</div>
      </body>
    </html>
  );
}
