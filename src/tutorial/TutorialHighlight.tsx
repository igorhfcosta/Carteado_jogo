import { useEffect } from 'react';

/** Also supports projected 3D labels: their existing Html anchors follow the camera. */
export function TutorialHighlight({ selector }: { selector: string }) {
  useEffect(() => {
    const marked = new Set<Element>();
    const update = () => {
      const targets = new Set(selector ? document.querySelectorAll(selector) : []);
      marked.forEach(element => {
        if (!targets.has(element)) { element.removeAttribute('data-tutorial-highlight'); marked.delete(element); }
      });
      targets.forEach(element => { element.setAttribute('data-tutorial-highlight', 'true'); marked.add(element); });
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); marked.forEach(element => element.removeAttribute('data-tutorial-highlight')); };
  }, [selector]);
  return null;
}
