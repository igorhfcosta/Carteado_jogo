import { useEffect, useRef, useState } from "react";

const menuLinks = [
  { label: "Início", href: "./index.html" },
  { label: "Como jogar", href: "./como-jogar.html" },
  { label: "Baixar", href: "./baixar.html" },
  { label: "Sobre o projeto", href: "./sobre.html" },
  { label: "Contato", href: "./contato.html" },
];

export function FloatingSiteMenu() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (
        target instanceof Node &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMenuOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={menuRef} className="floating-site-menu">
      <style>{floatingSiteMenuStyles}</style>
      <div className="floating-site-menu__pill">
        <span className="floating-site-menu__title">Simulador</span>
        <button
          type="button"
          className="floating-site-menu__button"
          aria-label="Abrir menu"
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen((current) => !current)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {isMenuOpen && (
        <nav className="floating-site-menu__dropdown" aria-label="Menu do site">
          {menuLinks.map((link) => (
            <a
              key={link.href}
              className="floating-site-menu__link"
              href={link.href}
              onClick={() => setIsMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

const floatingSiteMenuStyles = `
  .floating-site-menu {
    position: fixed;
    top: 14px;
    right: 14px;
    z-index: 10000;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 10px;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  .floating-site-menu__pill {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px 8px 18px;
    border-radius: 999px;
    background: rgba(18,0,47,0.72);
    border: 1px solid rgba(168,85,247,0.28);
    backdrop-filter: blur(12px);
    box-shadow:
      0 14px 34px rgba(0, 0, 0, 0.28),
      inset 0 1px 0 rgba(255, 255, 255, 0.06);
    color: #dac7ff;
  }

  .floating-site-menu__title {
    color: #dac7ff;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0;
    line-height: 1;
  }

  .floating-site-menu__button {
    width: 42px;
    height: 42px;
    border-radius: 14px;
    border: 1px solid rgba(168,85,247,0.22);
    background: rgba(255, 255, 255, 0.04);
    display: grid;
    place-items: center;
    cursor: pointer;
    gap: 4px;
    padding: 10px;
    transition: background .18s ease, transform .18s ease, border-color .18s ease, box-shadow .18s ease;
  }

  .floating-site-menu__button span {
    display: block;
    width: 18px;
    height: 2px;
    border-radius: 999px;
    background: #dac7ff;
  }

  .floating-site-menu__button:hover {
    background: rgba(95,34,200,0.18);
    border-color: rgba(168,85,247,0.36);
    box-shadow: 0 0 18px rgba(95,34,200,0.2);
    transform: translateY(-1px);
  }

  .floating-site-menu__dropdown {
    min-width: 218px;
    padding: 8px;
    border-radius: 18px;
    border: 1px solid rgba(168,85,247,0.28);
    background: rgba(18,0,47,0.78);
    backdrop-filter: blur(12px);
    box-shadow:
      0 18px 42px rgba(0, 0, 0, 0.34),
      0 0 28px rgba(95,34,200,0.12),
      inset 0 1px 0 rgba(255, 255, 255, 0.06);
    display: grid;
    gap: 4px;
    animation: floatingSiteMenuIn 160ms ease both;
  }

  .floating-site-menu__link {
    display: flex;
    align-items: center;
    min-height: 40px;
    padding: 0 12px;
    border-radius: 12px;
    color: #dac7ff;
    font-size: 13px;
    font-weight: 800;
    text-decoration: none;
    transition: background .16s ease, color .16s ease, transform .16s ease;
  }

  .floating-site-menu__link:hover,
  .floating-site-menu__link:focus-visible {
    background: rgba(95,34,200,0.18);
    color: #ffffff;
    transform: translateX(-2px);
    outline: none;
  }

  @keyframes floatingSiteMenuIn {
    from {
      opacity: 0;
      transform: translateY(-6px) scale(.98);
    }

    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
`;
