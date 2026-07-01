import React, { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

export const PWAInstall = () => {
  const [deferred, setDeferred] = useState(null);
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (standalone) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua) && !window.MSStream;
    if (ios && !sessionStorage.getItem("jt360_ios_install_dismissed")) {
      setIsIos(true);
      setVisible(true);
      return;
    }

    const handler = (e) => {
      e.preventDefault();
      setDeferred(e);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const onInstall = async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setVisible(false);
  };

  const dismiss = () => {
    setVisible(false);
    if (isIos) sessionStorage.setItem("jt360_ios_install_dismissed", "1");
  };

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-24 md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:w-80 z-[60] jt-card rounded-2xl p-4 reveal"
      data-testid="pwa-install-banner"
    >
      <button
        onClick={dismiss}
        className="absolute top-2 right-2 text-zinc-400 hover:text-white"
        data-testid="pwa-install-dismiss"
        aria-label="Fechar"
      >
        <X size={16} />
      </button>
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#6A00FF] to-[#2B0038]">
          <Download size={18} className="text-white" />
        </div>
        <div className="flex-1">
          <div className="font-display font-bold text-white text-lg">Instale o JT 360</div>
          {isIos ? (
            <p className="text-xs text-zinc-300 mt-1">
              Toque em <span className="font-bold">Compartilhar</span> e depois em{" "}
              <span className="font-bold">Adicionar à Tela de Início</span>.
            </p>
          ) : (
            <>
              <p className="text-xs text-zinc-300 mt-1">Acesse rapidamente direto da tela inicial.</p>
              <button
                onClick={onInstall}
                data-testid="pwa-install-btn"
                className="mt-2 text-xs font-mono-tech uppercase tracking-wider px-3 py-1.5 rounded-full bg-[#6A00FF] hover:bg-[#7A1AFF] text-white transition-all"
              >
                Instalar agora
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
