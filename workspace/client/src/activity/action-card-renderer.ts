export function renderActionCard(
  title: string,
  imageAlt: string,
  imagePath: string,
  canAfford: boolean,
  okId: string,
  cancelId: string,
  okLabel = "OK",
) {
  const disabled = canAfford
    ? ""
    : ' disabled title="You\'re out of turns." aria-disabled="true"';
  return `<article class="play-card camp-card"><h3>${title}</h3><div class="play-card-body"><img src="${imagePath}" alt="${imageAlt}" style="width:120px;height:120px;object-fit:contain"/></div></article><div class="travel-controls"><button id="${okId}" class="card-ok" type="button"${disabled}>${okLabel}</button><button id="${cancelId}" class="card-ok" type="button">Cancel</button></div>`;
}

export function renderTravelCard(
  route: string[],
  speed: number,
  canAfford: boolean,
  esc: (value: unknown) => string,
) {
  const visible = route
    .map(
      (hex, index) =>
        `<span${index >= speed + 1 ? ' class="travel-route-future"' : ""}>${esc(hex)}</span>`,
    )
    .join(" - ");
  const disabled = canAfford
    ? ""
    : ' disabled title="You\'re out of turns." aria-disabled="true"';
  return `<article class="play-card travel-card"><h3>Travel</h3><div class="play-card-body route-body"><p>${visible}</p></div></article><div class="travel-controls"><button id="travel-go" class="card-ok" type="button"${disabled}>Go</button><button id="travel-cancel" class="card-ok" type="button">Cancel</button></div>`;
}
