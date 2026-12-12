const $ = (id) => document.getElementById(id);
const original = $('original'),
    result = $('result');
const metaKeys = ['plant', 'place', 'light', 'env', 'camera', 'distance'];
let photos = [],
    current = null,
    points = [],
    experiments = [],
    formats = [],
    previewUrls = [];
const gray = (r, g, b) => Math.round(0.299 * r + 0.587 * g + 0.114 * b);
const clamp = (v) => Math.max(0, Math.min(255, v));

function hsi(r, g, b) {
    const sum = r + g + b,
        den = Math.sqrt((r - g) ** 2 + (r - b) * (g - b));
    let h = null;
    if (den > 0) {
        h =
            (Math.acos(Math.max(-1, Math.min(1, (r - g + (r - b)) / (2 * den)))) *
                180) /
            Math.PI;
        if (b > g) h = 360 - h;
    }
    return [h, sum === 0 ? 0 : (1 - (3 * Math.min(r, g, b)) / sum) * 100, sum / 3];
}

function data(c) {
    return c.getContext('2d').getImageData(0, 0, c.width, c.height);
}

function copyCanvas(src, dst, w = src.width, h = src.height) {
    dst.width = w;
    dst.height = h;
    dst.getContext('2d').drawImage(src, 0, 0, w, h);
}

function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob),
        a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function csv(name, headers, rows) {
    const quote = (v) => '"' + String(v ?? '').replaceAll('"', '""') + '"';
    saveBlob(
        new Blob(
            [
                '\ufeff' +
                [headers, ...rows].map((r) => r.map(quote).join(',')).join('\r\n')
            ],
            { type: 'text/csv;charset=utf-8' }
        ),
        name + '.csv'
    );
}

function blobCanvas(c, type = 'image/png', q) {
    return new Promise((resolve, reject) =>
        c.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Gagal membuat file'))),
            type,
            q
        )
    );
}

async function saveCanvas(c, name) {
    saveBlob(await blobCanvas(c), name + '.png');
}

function need() {
    if (!current) {
        alert('Masukkan foto terlebih dahulu.');
        return false;
    }
    return true;
}

function stem() {
    return current.id + '_' + current.file.name.replace(/\.[^.]+$/, '');
}

function metadata() {
    if (current) metaKeys.forEach((k) => (current[k] = $(k).value));
}

$('files').onchange = async (e) => {
    metadata();
    for (const file of e.target.files) {
        const url = URL.createObjectURL(file),
            img = new Image();
        img.src = url;
        try {
            await img.decode();
            const p = {
                id: 'P' + String(photos.length + 1).padStart(2, '0'),
                file,
                url,
                w: img.naturalWidth,
                h: img.naturalHeight
            };
            photos.push(p);
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.id + ' — ' + file.name;
            $('photos').append(opt);
        } catch {
            URL.revokeObjectURL(url);
            alert('Tidak dapat membuka ' + file.name);
        }
    }
    $('count').textContent = photos.length + ' foto (target minimal 15)';
    if (!current && photos.length) await selectPhoto(photos[0].id);
    e.target.value = '';
};

async function selectPhoto(id) {
    metadata();
    current = photos.find((p) => p.id === id);
    if (!current) return;
    const selected = current,
        img = new Image();
    img.src = selected.url;
    await img.decode();
    if (current !== selected) return;
    original.width = selected.w;
    original.height = selected.h;
    const ctx = original.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, original.width, original.height);
    ctx.drawImage(img, 0, 0);
    metaKeys.forEach((k) => ($(k).value = selected[k] || ''));
    $('photos').value = id;
    $('info').textContent =
        `${id} | ${selected.w} × ${selected.h} piksel | ${selected.w * selected.h} piksel | ${selected.file.size} byte | ${selected.file.type || 'format tidak diketahui'}`;
    $('op').value = 'original';
    copyCanvas(original, result);
    updateHist();
    result.dataset.name = stem() + '_asli';
    $('resultInfo').textContent = 'Citra asli';
    $('matrix').textContent = 'Klik citra asli.';
}

$('photos').onchange = (e) => selectPhoto(e.target.value);

$('saveMeta').onclick = () => {
    if (need()) {
        metadata();
        alert('Metadata tersimpan dalam sesi ini.');
    }
};

$('exportMeta').onclick = () => {
    metadata();
    csv(
        'dataset',
        [
            'ID',
            'Nama file',
            'Lebar',
            'Tinggi',
            'Jumlah piksel',
            'Byte',
            'MIME',
            'Tanaman',
            'Lokasi',
            'Cahaya',
            'Lingkungan',
            'Kamera',
            'Jarak cm'
        ],
        photos.map((p) => [
            p.id,
            p.file.name,
            p.w,
            p.h,
            p.w * p.h,
            p.file.size,
            p.file.type,
            ...metaKeys.map((k) => p[k])
        ])
    );
};

function hist(c) {
    const a = data(c).data,
        h = Array(256).fill(0);
    for (let j = 0; j < a.length; j += 4) h[gray(a[j], a[j + 1], a[j + 2])]++;
    return h;
}

function drawHist(c, h) {
    const ctx = c.getContext('2d'),
        w = c.width,
        H = c.height,
        max = Math.max(1, ...h),
        left = 54,
        bottom = H - 32;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, w, H);
    ctx.fillStyle = '#333';
    ctx.font = '11px Arial';
    ctx.fillText('Frekuensi piksel', 6, 12);
    for (let i = 0; i <= 4; i++) {
        let y = bottom - ((bottom - 24) * i) / 4;
        ctx.fillText(Math.round((max * i) / 4).toString(), 2, y + 3);
        ctx.strokeStyle = '#ddd';
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(w - 10, y);
        ctx.stroke();
    }
    ctx.fillStyle = '#416b4b';
    h.forEach((v, i) =>
        ctx.fillRect(
            left + (i * (w - left - 10)) / 256,
            bottom - (v / max) * (bottom - 24),
            (w - left - 10) / 256,
            (v / max) * (bottom - 24)
        )
    );
    ctx.fillStyle = '#333';
    [0, 64, 128, 192, 255].forEach((i) =>
        ctx.fillText(i, left + (i * (w - left - 20)) / 255, bottom + 15)
    );
    ctx.fillText('Intensitas grayscale', w / 2 - 45, H - 3);
}

function updateHist() {
    drawHist($('hist1'), hist(original));
    drawHist($('hist2'), hist(result));
}

$('apply').onclick = () => {
    if (!need()) return;
    const op = $('op').value,
        scale = Number($('scale').value),
        L = Number($('levels').value),
        k = clamp(Number($('bright').value) || 0);
    copyCanvas(
        original,
        result,
        op === 'sampling'
            ? Math.max(1, Math.round((original.width * scale) / 100))
            : original.width,
        op === 'sampling'
            ? Math.max(1, Math.round((original.height * scale) / 100))
            : original.height
    );
    if (!['original', 'sampling'].includes(op)) {
        const im = data(result),
            a = im.data;
        let lut = [];
        if (op === 'equal') {
            const h = hist(original),
                n = original.width * original.height,
                first = h.find((v) => v > 0) || 0;
            let cum = 0;
            lut = h.map((v, i) => {
                cum += v;
                return n === first
                    ? i
                    : clamp(Math.round(((cum - first) * 255) / (n - first)));
            });
        }
        for (let j = 0; j < a.length; j += 4) {
            let r = a[j],
                g = a[j + 1],
                b = a[j + 2],
                v = gray(r, g, b),
                out;
            if (op === 'gray') out = [v, v, v];
            else if (op === 'negative') out = [255 - r, 255 - g, 255 - b];
            else if (op === 'bright') out = [clamp(r + k), clamp(g + k), clamp(b + k)];
            else if (op === 'quant') {
                v = Math.round((Math.round((v * (L - 1)) / 255) * 255) / (L - 1));
                out = [v, v, v];
            } else if (op === 'equal') {
                v = lut[v];
                out = [v, v, v];
            } else if (op === 'r') out = [r, 0, 0];
            else if (op === 'g') out = [0, g, 0];
            else if (op === 'b') out = [0, 0, b];
            else {
                const [h, s, i] = hsi(r, g, b);
                v =
                    op === 'h'
                        ? h === null
                            ? 0
                            : (h * 255) / 360
                        : op === 's'
                            ? (s * 255) / 100
                            : i;
                out = [v, v, v];
            }
            a[j] = out[0];
            a[j + 1] = out[1];
            a[j + 2] = out[2];
        }
        result.getContext('2d').putImageData(im, 0, 0);
    }
    const param =
        op === 'sampling'
            ? scale + '%'
            : op === 'quant'
                ? L + ' tingkat'
                : op === 'bright'
                    ? k
                    : '-';
    const h = hist(result),
        n = result.width * result.height,
        mean = h.reduce((s, v, i) => s + i * v, 0) / n;
    experiments.push([
        current.id,
        op,
        param,
        result.width,
        result.height,
        n,
        mean.toFixed(3),
        h[0],
        h[255]
    ]);
    $('resultInfo').textContent =
        `${op} (${param}) | ${result.width} × ${result.height} | ${n} piksel | Rata-rata grayscale ${mean.toFixed(2)}`;
    result.dataset.name = stem() + '_' + op + '_' + String(param).replace('%', 'pct');
    updateHist();
};

$('download').onclick = () => {
    if (need()) saveCanvas(result, result.dataset.name || stem() + '_asli');
};

$('exportExp').onclick = () =>
    csv(
        'eksperimen',
        [
            'Foto',
            'Operasi',
            'Parameter',
            'Lebar',
            'Tinggi',
            'Piksel',
            'Rata-rata grayscale',
            'Piksel 0',
            'Piksel 255'
        ],
        experiments
    );

$('saveHist').onclick = () => {
    if (need()) {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 250;
        const ctx = c.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = 'black';
        ctx.font = '14px Arial';
        ctx.fillText('Histogram asli', 10, 18);
        ctx.fillText('Histogram hasil — ' + $('op').value, 522, 18);
        ctx.drawImage($('hist1'), 0, 26);
        ctx.drawImage($('hist2'), 512, 26);
        saveCanvas(c, stem() + '_histogram');
    }
};

const fmt = (v) => (v === null ? '' : typeof v === 'number' ? Number(v.toFixed(3)) : v);

function row(t, values) {
    const tr = document.createElement('tr');
    values.forEach((v) => {
        const td = document.createElement('td');
        td.textContent = fmt(v);
        tr.append(td);
    });
    t.append(tr);
    return tr;
}

original.onclick = (e) => {
    if (!need()) return;
    const rect = original.getBoundingClientRect(),
        x = Math.min(
            original.width - 1,
            Math.max(
                0,
                Math.floor(((e.clientX - rect.left) * original.width) / rect.width)
            )
        ),
        y = Math.min(
            original.height - 1,
            Math.max(
                0,
                Math.floor(((e.clientY - rect.top) * original.height) / rect.height)
            )
        );
    const ctx = original.getContext('2d'),
        [r, g, b] = ctx.getImageData(x, y, 1, 1).data,
        [h, s, i] = hsi(r, g, b),
        label = $('point').value.trim() || 'T1';
    metadata();
    const p = [current.id, label, x, y, r, g, b, h, s, i];
    const old = points.findIndex((p) => p[0] === current.id && p[1] === label);
    if (old >= 0) points[old] = p;
    else points.push(p);
    renderPoints();
    $('pixel').textContent =
        `${current.id} ${label} (${x}, ${y}) — RGB: ${r}, ${g}, ${b}; H: ${h === null ? 'tidak terdefinisi' : fmt(h) + '°'}, S: ${fmt(s)}%, I: ${fmt(i)}`;
    const lines = [];
    for (let dy = -2; dy <= 2; dy++) {
        const line = [];
        for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx,
                yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= original.width || yy >= original.height)
                line.push('  -');
            else {
                const a = ctx.getImageData(xx, yy, 1, 1).data;
                line.push(String(gray(a[0], a[1], a[2])).padStart(3));
            }
        }
        lines.push(line.join('  '));
    }
    $('matrix').textContent = lines.join('\n');
    const C = 1 - r / 255,
        M = 1 - g / 255,
        Y = 1 - b / 255,
        K = Math.min(C, M, Y);
    const cmyk =
        K === 1
            ? [0, 0, 0, 1]
            : [(C - K) / (1 - K), (M - K) / (1 - K), (Y - K) / (1 - K), K];
    $('cmy').textContent =
        `CMY: ${[C, M, Y].map((v) => (v * 100).toFixed(2) + '%').join(', ')} | CMYK: ${cmyk.map((v) => (v * 100).toFixed(2) + '%').join(', ')}`;
};

function renderPoints() {
    $('pointRows').replaceChildren();
    points.forEach((p) => row($('pointRows'), p));
    charts();
}

$('exportPoints').onclick = () =>
    csv(
        'rgb_hsi',
        [
            'Foto',
            'Titik',
            'x',
            'y',
            'R',
            'G',
            'B',
            'H derajat',
            'S persen',
            'I',
            'Kondisi cahaya',
            'Lingkungan'
        ],
        points.map((p) => [
            ...p.map(fmt),
            photos.find((a) => a.id === p[0])?.light,
            photos.find((a) => a.id === p[0])?.env
        ])
    );

$('clearPoints').onclick = () => {
    if (confirm('Hapus seluruh data piksel?')) {
        points = [];
        renderPoints();
    }
};

function chart(c, ps, series, max, title) {
    const ctx = c.getContext('2d'),
        w = c.width,
        H = c.height,
        left = 48,
        right = w - 20,
        top = 40,
        bottom = H - 65;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, w, H);
    ctx.fillStyle = '#222';
    ctx.font = 'bold 15px Arial';
    ctx.fillText(title, 10, 18);
    ctx.font = '11px Arial';
    for (let j = 0; j <= 4; j++) {
        const y = bottom - ((bottom - top) * j) / 4;
        ctx.fillStyle = '#333';
        ctx.fillText(Math.round((max * j) / 4), 10, y + 4);
        ctx.strokeStyle = '#ddd';
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
    }
    if (!ps.length) {
        ctx.fillText('Belum ada data titik.', left, top + 20);
        return;
    }
    const step = (right - left) / ps.length,
        bw = Math.min(18, step / (series.length + 1));
    ps.forEach((p, i) => {
        series.forEach(([idx, name, color], j) => {
            if (p[idx] === null) return;
            ctx.fillStyle = color;
            const bh = ((bottom - top) * p[idx]) / max;
            ctx.fillRect(
                left + i * step + (step - bw * series.length) / 2 + j * bw,
                bottom - bh,
                bw - 1,
                bh
            );
        });
        if (ps.length <= 30 || i % Math.ceil(ps.length / 30) === 0) {
            ctx.save();
            ctx.translate(left + (i + 0.5) * step, bottom + 5);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = '#333';
            ctx.fillText(p[0] + ' ' + p[1], 0, 0);
            ctx.restore();
        }
    });
    series.forEach(([idx, name, color], i) => {
        ctx.fillStyle = color;
        ctx.fillRect(left + i * 100, 25, 10, 10);
        ctx.fillStyle = '#222';
        ctx.fillText(name, left + 14 + i * 100, 34);
    });
}

function charts() {
    const f = $('chartFilter').value.trim().toLowerCase(),
        ps = points
            .filter((p) => !f || p[1].toLowerCase() === f)
            .sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    chart(
        $('rgbChart'),
        ps,
        [
            [4, 'Red', '#d23b35'],
            [5, 'Green', '#28843a'],
            [6, 'Blue', '#3569ce'],
            [9, 'Intensity', '#555']
        ],
        255,
        'Perbandingan RGB dan Intensity (0–255)'
    );
    chart($('hChart'), ps, [[7, 'Hue', '#9b6528']], 360, 'Perbandingan Hue (derajat)');
    chart(
        $('sChart'),
        ps,
        [[8, 'Saturation', '#7854ab']],
        100,
        'Perbandingan Saturation (%)'
    );
}

$('chartFilter').oninput = charts;

$('saveCharts').onclick = () => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 840;
    const ctx = c.getContext('2d');
    ['rgbChart', 'hChart', 'sChart'].forEach((id, i) =>
        ctx.drawImage($(id), 0, i * 280)
    );
    saveCanvas(c, 'grafik_RGB_HSI');
};

charts();

// Baseline TIFF little-endian, satu strip RGB, 8 bit per kanal, tanpa kompresi.
function makeTIFF(c) {
    const w = c.width,
        h = c.height,
        rgba = data(c).data,
        n = 12,
        ifd = 8,
        bits = ifd + 2 + n * 12 + 4,
        offset = bits + 6,
        buf = new ArrayBuffer(offset + w * h * 3),
        v = new DataView(buf);
    v.setUint16(0, 0x4949, true);
    v.setUint16(2, 42, true);
    v.setUint32(4, ifd, true);
    v.setUint16(ifd, n, true);
    let pos = ifd + 2;
    function tag(id, type, count, value) {
        v.setUint16(pos, id, true);
        v.setUint16(pos + 2, type, true);
        v.setUint32(pos + 4, count, true);
        v.setUint32(pos + 8, value, true);
        pos += 12;
    }
    tag(256, 4, 1, w);
    tag(257, 4, 1, h);
    tag(258, 3, 3, bits);
    tag(259, 3, 1, 1);
    tag(262, 3, 1, 2);
    tag(273, 4, 1, offset);
    tag(274, 3, 1, 1);
    tag(277, 3, 1, 3);
    tag(278, 4, 1, h);
    tag(279, 4, 1, w * h * 3);
    tag(284, 3, 1, 1);
    tag(339, 3, 1, 1);
    v.setUint32(pos, 0, true);
    for (let i = 0; i < 3; i++) v.setUint16(bits + i * 2, 8, true);
    const rgb = new Uint8Array(buf, offset);
    for (let i = 0, j = 0; i < rgba.length; i += 4) {
        rgb[j++] = rgba[i];
        rgb[j++] = rgba[i + 1];
        rgb[j++] = rgba[i + 2];
    }
    return new Blob([buf], { type: 'image/tiff' });
}

$('compare').onclick = async () => {
    if (!need()) return;
    const p = current,
        button = $('compare');
    button.disabled = true;
    try {
        const tiff = makeTIFF(original),
            jpgPromise = blobCanvas(original, 'image/jpeg', 0.9),
            pngPromise = blobCanvas(original);
        const [jpg, png] = await Promise.all([jpgPromise, pngPromise]);
        previewUrls.forEach(URL.revokeObjectURL);
        previewUrls = [URL.createObjectURL(jpg), URL.createObjectURL(png)];
        $('jpegPreview').src = previewUrls[0];
        $('pngPreview').src = previewUrls[1];
        for (const [format, b, desc] of [
            ['JPEG', jpg, 'Lossy; kualitas 0,9'],
            ['PNG', png, 'Lossless'],
            ['TIFF', tiff, 'RGB tanpa kompresi']
        ]) {
            const values = [p.id, format, b.size, p.w + ' × ' + p.h, desc];
            formats.push(values);
            const tr = row($('formatRows'), values),
                td = document.createElement('td'),
                a = document.createElement('button');
            a.textContent = 'Unduh';
            a.onclick = () =>
                saveBlob(
                    b,
                    p.id + '.' + (format === 'JPEG' ? 'jpg' : format.toLowerCase())
                );
            td.append(a);
            tr.append(td);
        }
    } catch (e) {
        alert(e.message);
    } finally {
        button.disabled = false;
    }
};

$('exportFormats').onclick = () =>
    csv(
        'format_citra',
        ['Foto', 'Format', 'Ukuran byte', 'Resolusi', 'Karakteristik'],
        formats
    );
