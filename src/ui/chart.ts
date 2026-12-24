// A small line chart on a plain 2D canvas, and the thinning of a long history.

export type Series = { values: ArrayLike<number>; colour: string };

// Keeps every second record once there are more than `most`.
// Why: a world can run for hours. The charts do not need every record of the far past, and the memory must stay small.
export function thin<T>(records: T[], most: number): void {
  if (records.length <= most) return;
  let kept = 0;
  for (let k = 0; k < records.length; k += 2) records[kept++] = records[k];
  records.length = kept;
}

// Draws the lines of `series` over the time in `ticks`.
// top: the value at the top edge. Leave it out and the chart uses the highest value it has to draw.
export function drawChart(canvas: HTMLCanvasElement, ticks: ArrayLike<number>, series: Series[], top?: number): void {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (width < 2 || height < 2) return;
  const sharp = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width * sharp) || canvas.height !== Math.round(height * sharp)) {
    canvas.width = Math.round(width * sharp);
    canvas.height = Math.round(height * sharp);
  }
  const pen = canvas.getContext('2d');
  if (!pen) return;
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  pen.clearRect(0, 0, width, height);

  // the ground line
  pen.strokeStyle = 'rgba(43, 42, 39, 0.14)';
  pen.lineWidth = 1;
  pen.beginPath();
  pen.moveTo(0, height - 0.5);
  pen.lineTo(width, height - 0.5);
  pen.stroke();

  const n = ticks.length;
  if (n < 2) return;
  let max = top ?? 0;
  if (top === undefined) {
    for (const s of series) for (let k = 0; k < n; k++) if (s.values[k] > max) max = s.values[k];
  }
  if (max <= 0) max = 1;

  const first = ticks[0];
  const span = ticks[n - 1] - first || 1;
  const stride = Math.max(1, Math.floor(n / (width * 2)));      // no more than two points for each pixel
  pen.lineWidth = 1.6;
  pen.lineJoin = 'round';
  for (const s of series) {
    pen.strokeStyle = s.colour;
    pen.beginPath();
    for (let k = 0; k < n; k += stride) {
      const x = (ticks[k] - first) / span * width;
      const y = height - 2 - Math.min(1, s.values[k] / max) * (height - 5);
      if (k === 0) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
    pen.stroke();
  }
}
