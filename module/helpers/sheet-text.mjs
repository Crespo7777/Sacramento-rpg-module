function getRootElement(root) {
  return globalThis.jQuery && root instanceof globalThis.jQuery ? root[0] : root;
}

function measureText(input, fontSize) {
  const style = getComputedStyle(input);
  const probe = document.createElement("span");
  probe.textContent = input.value || input.placeholder || "";
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  probe.style.whiteSpace = "pre";
  probe.style.pointerEvents = "none";
  probe.style.fontFamily = style.fontFamily;
  probe.style.fontWeight = style.fontWeight;
  probe.style.fontStyle = style.fontStyle;
  probe.style.letterSpacing = style.letterSpacing;
  probe.style.fontSize = `${fontSize}px`;
  document.body.appendChild(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return width;
}

function fitInput(input) {
  const style = getComputedStyle(input);
  const maxSize = Number.parseFloat(input.dataset.fitMax || style.fontSize) || 26;
  const minSize = Number.parseFloat(input.dataset.fitMin || "16") || 16;
  const padding =
    (Number.parseFloat(style.paddingLeft) || 0) +
    (Number.parseFloat(style.paddingRight) || 0) +
    6;
  const availableWidth = input.clientWidth - padding;

  if (availableWidth <= 0) return;

  let size = maxSize;
  while (size > minSize && measureText(input, size) > availableWidth) {
    size -= 1;
  }

  input.style.fontSize = `${size}px`;
}

export function fitSheetNameInputs(root, selector) {
  const element = getRootElement(root);
  if (!element) return;

  const inputs = element.querySelectorAll(selector);
  for (const input of inputs) {
    const fit = () => fitInput(input);
    requestAnimationFrame(fit);
    document.fonts?.ready?.then(fit);

    if (input.dataset.sacramentoFitBound === "true") continue;
    input.dataset.sacramentoFitBound = "true";
    input.addEventListener("input", fit);
  }
}
