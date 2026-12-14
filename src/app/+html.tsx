import { ScrollViewStyleReset } from "expo-router/html";

const registrarSw = `
if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js").catch(function (err) {
      console.warn("Service worker não registrado:", err);
    });
  });
}`;

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />

        {/* PWA manifest */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#000000" />

        {/* iOS precisa disso separado, Safari ignora o manifest */}
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />

        {/* Service worker: o app abre sem internet (só no site publicado;
            no `expo start` atrapalharia o recarregamento) */}
        {process.env.NODE_ENV === "production" ? (
          <script dangerouslySetInnerHTML={{ __html: registrarSw }} />
        ) : null}

        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
