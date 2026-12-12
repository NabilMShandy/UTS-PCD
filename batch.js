// Eksekusi batch dengan fungsi dan handler yang sama seperti script.js.
async function runPhoto(meta, coordinates, url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  original.width = img.naturalWidth;
  original.height = img.naturalHeight;

  const ctx = original.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, original.width, original.height);
  ctx.drawImage(img, 0, 0);

  current = {
    id: meta.id,
    file: { name: meta.input },
    w: original.width,
    h: original.height
  };

  const prevUpdate = updateHist;
  updateHist = () => { };
  const start = experiments.length,
    previews = {},
    histogram = hist(original);

  const preview = (c) => {
    const t = document.createElement('canvas'),
      scale = Math.min(1, 420 / Math.max(c.width, c.height));
    copyCanvas(
      c,
      t,
      Math.max(1, Math.round(c.width * scale)),
      Math.max(1, Math.round(c.height * scale))
    );
    return t.toDataURL('image/png').split(',')[1];
  };

  const stats = (h) => {
    const n = h.reduce((a, b) => a + b, 0),
      mean = h.reduce((a, v, i) => a + v * i, 0) / n;
    return {
      mean,
      sd: Math.sqrt(h.reduce((a, v, i) => a + v * (i - mean) ** 2, 0) / n),
      levels: h.filter((v) => v).length,
      black: h[0],
      white: h[255]
    };
  };

  previews.original = preview(original);
  const details = { original: stats(histogram) };
  let equalHist;

  const ops = [
    ['sampling', 100],
    ['sampling', 50],
    ['sampling', 25],
    ['sampling', 10],
    ['quant', 256],
    ['quant', 64],
    ['quant', 16],
    ['quant', 4],
    ['gray', 0],
    ['negative', 0],
    ['bright', 30],
    ['bright', 60],
    ['bright', 90],
    ['equal', 0],
    ['r', 0],
    ['g', 0],
    ['b', 0],
    ['h', 0],
    ['s', 0],
    ['i', 0]
  ];

  try {
    for (const [op, p] of ops) {
      $('op').value = op;
      if (op === 'sampling') $('scale').value = p;
      if (op === 'quant') $('levels').value = p;
      if (op === 'bright') $('bright').value = p;
      $('apply').onclick();
      const key = op + (p ? '_' + p : '');
      previews[key] = preview(result);
      if (['gray', 'equal', 'bright', 'quant'].includes(op)) {
        const h = hist(result);
        details[key] = stats(h);
        if (op === 'equal') equalHist = h;
      }
    }

    const pts = coordinates.map(([u, v], i) => {
      const x = Math.round(u * (original.width - 1)),
        y = Math.round(v * (original.height - 1)),
        [r, g, b] = ctx.getImageData(x, y, 1, 1).data,
        [h, s, intensity] = hsi(r, g, b);
      return {
        id: meta.id,
        point: 'T' + (i + 1),
        x,
        y,
        r,
        g,
        b,
        h,
        s,
        i: intensity
      };
    });

    const p = pts[0],
      matrix = Array.from({ length: 5 }, (_, j) =>
        Array.from({ length: 5 }, (_, i) => {
          const [r, g, b] = ctx.getImageData(
            p.x + i - 2,
            p.y + j - 2,
            1,
            1
          ).data;
          return gray(r, g, b);
        })
      );

    const [jpg, png] = await Promise.all([
      blobCanvas(original, 'image/jpeg', 0.9),
      blobCanvas(original)
    ]);
    const tiff = makeTIFF(original);

    return {
      w: original.width,
      h: original.height,
      previews,
      details,
      histogram,
      equalHist,
      points: pts,
      matrix,
      experiments: experiments.slice(start),
      formats: { JPEG: jpg.size, PNG: png.size, TIFF: tiff.size }
    };
  } finally {
    updateHist = prevUpdate;
    original.width = 1;
    original.height = 1;
    result.width = 1;
    result.height = 1;
  }
}
