(function () {
  "use strict";

  const ZEROS = [14.1347, 21.0220, 25.0109, 30.4249, 32.9351, 37.5862];
  // 第 1 关题库：按难度从易到难排列，每轮随机抽 8 道再按难度升序出题。
  // 每对数里一个是合数诱饵，一个是真素数；分解式与素性均已验算。
  const G1_TOTAL = 8;
  const G1_BANK = [
    { nums: [91, 97], prime: 97, note: "91 = 7 × 13，常被当成素数；97 才是两位数里最大的素数。" },
    { nums: [119, 127], prime: 127, note: "119 = 7 × 17；127 是梅森素数 2^7 - 1。" },
    { nums: [143, 149], prime: 149, note: "143 = 11 × 13；149 才是素数，11 和 13 都试一遍才放心。" },
    { nums: [169, 173], prime: 173, note: "169 = 13 × 13，是平方数；173 才是素数。" },
    { nums: [161, 163], prime: 163, note: "161 = 7 × 23；163 是著名的黑格纳数兼素数！" },
    { nums: [221, 223], prime: 223, note: "221 = 13 × 17；223 才是真正的素数。" },
    { nums: [323, 331], prime: 331, note: "323 = 17 × 19；331 是素数。" },
    { nums: [391, 397], prime: 397, note: "391 = 17 × 23；397 才是素数。" },
    { nums: [437, 439], prime: 439, note: "437 = 19 × 23；439 才是素数。" },
    { nums: [529, 541], prime: 541, note: "529 = 23 × 23，是平方数；541 才是素数。" },
    { nums: [899, 907], prime: 907, note: "899 = 29 × 31；907 才是素数。" },
    { nums: [961, 967], prime: 967, note: "961 = 31 × 31，是平方数；967 才是素数。" },
    { nums: [1001, 1009], prime: 1009, note: "1001 = 7 × 11 × 13；1009 才是素数。" },
    { nums: [1147, 1153], prime: 1153, note: "1147 = 31 × 37；1153 才是素数，个位是 3 不代表能被 3 整除。" },
    { nums: [2047, 2053], prime: 2053, note: "2047 = 23 × 89；2053 才是素数。" },
    { nums: [3127, 3137], prime: 3137, note: "3127 = 53 × 59；3137 才是素数。" }
  ];
  // 本地直觉快问快答题库（与第 1 关题库不重叠，素性均已验算）
  const QUICK_BANK = [
    { nums: [111, 113, 119], prime: 113, note: "111 能被 3 整除（1+1+1=3），119 = 7 × 17，只有 113 是素数！" },
    { nums: [201, 211], prime: 211, note: "201 = 3 × 67；211 才是素数。" },
    { nums: [301, 307], prime: 307, note: "301 = 7 × 43；307 才是素数。" },
    { nums: [501, 503], prime: 503, note: "501 = 3 × 167；503 才是素数。" },
    { nums: [57, 59], prime: 59, note: "57 = 3 × 19；59 才是素数。" },
    { nums: [87, 89], prime: 89, note: "87 = 3 × 29；89 才是素数，它还是斐波那契素数！" },
    { nums: [121, 131], prime: 131, note: "121 = 11 × 11，是平方数；131 才是素数。" },
    { nums: [249, 251], prime: 251, note: "249 = 3 × 83；251 才是素数。" }
  ];
  const PRIMES_UP_TO_30 = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];

  // Borwein weights for n = 32 (pure IEEE-754 recurrence, ES2017-safe)
  const BORWEIN_N = 32;
  const BORWEIN_C = (function () {
    const n = BORWEIN_N;
    const terms = new Array(n + 1);
    let t = 1.0;
    terms[0] = t;
    let dn = t;
    for (let i = 1; i <= n; i++) {
      t = t * (2.0 * (n + i - 1) * (n - i + 1)) / (i * (2.0 * i - 1.0));
      terms[i] = t;
      dn += t;
    }
    const c = new Array(n);
    let tail = dn;
    for (let k = 0; k < n; k++) {
      c[k] = tail / dn;
      tail -= terms[k];
    }
    return c;
  })();

  let state = {
    g1Questions: [],
    g1Index: 0,
    g1Score: 0,
    g1Answered: false,
    capturedZeros: new Set(),
    harmUsed: 0,
    lastDataUrl: "",
    lastResultSummary: "",
    aiMessages: []
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function isXhsContainer() {
    return !!(window.xhs && window.xhs.miniTool);
  }

  function parseBuildVersionCode(ver) {
    if (ver === null || ver === undefined) return null;
    if (typeof ver === "number") {
      if (!isFinite(ver) || ver < 0 || Math.floor(ver) !== ver) return null;
      return ver >= 100000 ? Math.floor(ver / 1000) : ver;
    }
    if (typeof ver === "string") {
      const s = ver.trim();
      if (/^\d+$/.test(s)) {
        const num = parseInt(s, 10);
        if (!isFinite(num) || num < 0) return null;
        return num >= 100000 ? Math.floor(num / 1000) : num;
      }
      const m = s.match(/^(\d+)\.(\d+)(?:\.(\d+))?$/);
      if (m) {
        const maj = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        const pat = m[3] ? parseInt(m[3], 10) : 0;
        if (maj > 999 || min > 99 || pat > 9) return null;
        return maj * 1000 + min * 10 + pat;
      }
    }
    return null;
  }

  // Version may come from sync launchOptions or async getLaunchOptions(). Fall back to
  // the async call whenever the sync value yields NO valid code, with a finite timeout so
  // result rendering or button actions never hang indefinitely if the bridge never settles.
  async function getClientVersionCode(timeoutMs) {
    try {
      const xhsObj = window.xhs;
      if (!xhsObj) return null;
      let opts = xhsObj.launchOptions;
      let ver = opts && opts.miniToolEnv && opts.miniToolEnv.buildVersion;
      let code = parseBuildVersionCode(ver);
      if (code == null && xhsObj.miniTool && typeof xhsObj.miniTool.getLaunchOptions === "function") {
        const ms = typeof timeoutMs === "number" ? timeoutMs : 2500;
        const launchPromise = Promise.resolve(xhsObj.miniTool.getLaunchOptions());
        const timeoutPromise = new Promise(function (resolve) {
          setTimeout(function () { resolve(null); }, ms);
        });
        opts = await Promise.race([launchPromise, timeoutPromise]);
        ver = opts && opts.miniToolEnv && opts.miniToolEnv.buildVersion;
        code = parseBuildVersionCode(ver);
      }
      return code;
    } catch (e) {
      return null;
    }
  }

  function showSection(id, pillText) {
    ["sec-intro", "sec-g1", "sec-g2", "sec-g3", "sec-res"].forEach(function (s) {
      byId(s).classList.add("hidden");
    });
    byId(id).classList.remove("hidden");
    byId("stepPill").textContent = pillText;
  }

  function startTest() {
    const shuffled = G1_BANK.slice().sort(function () { return Math.random() - 0.5; }).slice(0, G1_TOTAL);
    // 按题库原顺序（难度从易到难）出题，保证每轮都有难度梯度
    shuffled.sort(function (a, b) { return G1_BANK.indexOf(a) - G1_BANK.indexOf(b); });
    state = {
      g1Questions: shuffled,
      g1Index: 0,
      g1Score: 0,
      g1Answered: false,
      capturedZeros: new Set(),
      harmUsed: 0,
      lastDataUrl: "",
      lastResultSummary: "",
      aiMessages: []
    };
    renderG1();
    showSection("sec-g1", "第 1 / 3 关");
  }

  function renderG1() {
    const q = state.g1Questions[state.g1Index];
    state.g1Answered = false;
    byId("g1Round").textContent = (state.g1Index + 1) + " / " + G1_TOTAL;
    byId("g1Score").textContent = String(state.g1Score);
    byId("g1Feedback").classList.add("hidden");
    byId("g1NextBtn").classList.add("hidden");

    const grid = byId("g1Choices");
    grid.innerHTML = "";
    const pair = q.nums.slice().sort(function () { return Math.random() - 0.5; });
    pair.forEach(function (n) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.textContent = String(n);
      btn.addEventListener("click", function () {
        pickG1(n, btn);
      });
      grid.appendChild(btn);
    });
  }

  function pickG1(n, btn) {
    if (state.g1Answered) return;
    state.g1Answered = true;
    const q = state.g1Questions[state.g1Index];
    const fb = byId("g1Feedback");
    if (n === q.prime) {
      state.g1Score++;
      btn.classList.add("selected-right");
      fb.className = "feedback ok";
      fb.textContent = "直觉很准！ " + q.note;
    } else {
      btn.classList.add("selected-wrong");
      fb.className = "feedback";
      fb.textContent = "差一点点！ " + q.note;
    }
    byId("g1Score").textContent = String(state.g1Score);
    fb.classList.remove("hidden");
    const nextBtn = byId("g1NextBtn");
    nextBtn.textContent = state.g1Index < G1_TOTAL - 1 ? "下一题" : "进入第 2 关";
    nextBtn.classList.remove("hidden");
  }

  function nextG1() {
    if (state.g1Index < G1_TOTAL - 1) {
      state.g1Index++;
      renderG1();
    } else {
      showSection("sec-g2", "第 2 / 3 关");
      updateZeta();
    }
  }

  // Real |zeta(sigma + it)| via Borwein's alternating eta series
  function zetaMag(sigma, t) {
    const n = BORWEIN_N;
    let etaRe = 0;
    let etaIm = 0;
    for (let k = 0; k < n; k++) {
      const m = k + 1;
      const logm = Math.log(m);
      const amp = Math.exp(-sigma * logm);
      const angle = -t * logm;
      const sign = (k % 2 === 0 ? 1 : -1) * BORWEIN_C[k];
      etaRe += sign * amp * Math.cos(angle);
      etaIm += sign * amp * Math.sin(angle);
    }
    // 1 - 2^(1 - s)
    const ln2 = Math.LN2;
    const pAmp = Math.exp((1 - sigma) * ln2);
    const pAng = -t * ln2;
    const denRe = 1 - pAmp * Math.cos(pAng);
    const denIm = -pAmp * Math.sin(pAng);
    const denMag2 = denRe * denRe + denIm * denIm;
    if (denMag2 < 1e-14) return 0;
    const etaMag = Math.sqrt(etaRe * etaRe + etaIm * etaIm);
    return etaMag / Math.sqrt(denMag2);
  }

  function updateZeta() {
    const sigma = parseFloat(byId("sigmaSlider").value);
    const t = parseFloat(byId("tSlider").value);
    byId("sigmaVal").textContent = sigma.toFixed(2);
    byId("tVal").textContent = t.toFixed(2);

    const mag = zetaMag(sigma, t);
    byId("zetaMag").textContent = mag.toFixed(3);

    const SIGMA_EPS = 1e-9;
    let hitZero = null;
    let nearZero = null;
    const inSigmaHitWindow = Math.abs(sigma - 0.5) <= 0.02 + SIGMA_EPS;
    const inSigmaNearWindow = Math.abs(sigma - 0.5) <= 0.03 + SIGMA_EPS;
    if (inSigmaHitWindow) {
      for (let i = 0; i < ZEROS.length; i++) {
        if (Math.abs(t - ZEROS[i]) <= 0.15 + SIGMA_EPS && mag <= 0.08) {
          hitZero = { idx: i + 1, val: ZEROS[i] };
          state.capturedZeros.add(i + 1);
        }
      }
    }
    if (!hitZero && inSigmaNearWindow) {
      for (let i = 0; i < ZEROS.length; i++) {
        if (Math.abs(t - ZEROS[i]) <= 0.35 + SIGMA_EPS) {
          nearZero = { idx: i + 1, val: ZEROS[i] };
        }
      }
    }

    byId("zeroHits").textContent = state.capturedZeros.size + " / 6";
    byId("g2BtnHits").textContent = String(state.capturedZeros.size);

    const fb = byId("g2Feedback");
    if (hitZero) {
      fb.className = "feedback ok";
      fb.textContent = "阈值命中！已定位到第 " + hitZero.idx + " 个已知零点附近（0.50 + " + hitZero.val.toFixed(4) + "i），数值近似 |ζ(s)| ≈ " + mag.toFixed(3) + "（≤ 0.08 演示阈值，非精确求根）。";
    } else if (nearZero) {
      fb.className = "feedback";
      if (!inSigmaHitWindow) {
        fb.textContent = "已进入第 " + nearZero.idx + " 零点附近 t 区间，请把 σ 调至 0.48–0.52（当前 " + sigma.toFixed(2) + "）再微调 t 使数值近似 |ζ(s)| ≤ 0.08。";
      } else {
        fb.textContent = "已进入第 " + nearZero.idx + " 零点附近区间，继续微调 t 使数值近似 |ζ(s)| ≤ 0.08（当前 " + mag.toFixed(3) + "）即可触发演示命中！";
      }
    } else if (inSigmaNearWindow) {
      fb.className = "feedback";
      fb.textContent = "已接近临界线 σ = 0.50！慢慢滑动 t（提示：14.13、21.02、25.01、30.42、32.94、37.59 附近有零点近似波谷）。";
    } else {
      fb.className = "feedback";
      fb.textContent = "当前偏离临界线，先把 σ 调回 0.50 附近再寻找零点近似波谷！";
    }

    drawZetaCanvas(sigma, t, mag, !!hitZero);
  }

  function drawZetaCanvas(sigma, t, mag, isHit) {
    const canvas = byId("zetaCanvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "#232936";
    ctx.lineWidth = 1;
    for (let x = 20; x < w; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 20; y < h; y += 36) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    ctx.beginPath();
    for (let px = 0; px <= w; px += 2) {
      const tt = 8 + (px / w) * 32;
      const m = zetaMag(sigma, tt);
      const py = h - 24 - Math.min(m, 2.8) * 60;
      if (px === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = Math.abs(sigma - 0.5) <= 0.03 ? "#2dd4bf" : "#fbbf24";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.font = "10px sans-serif";
    ZEROS.forEach(function (z, idx) {
      const zx = ((z - 8) / 32) * w;
      ctx.beginPath();
      ctx.arc(zx, h - 24, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText("t" + (idx + 1), zx - 6, h - 8);
    });

    const cx = ((t - 8) / 32) * w;
    const cy = h - 24 - Math.min(mag, 2.8) * 60;
    ctx.beginPath();
    ctx.arc(cx, cy, isHit ? 8 : 6, 0, Math.PI * 2);
    ctx.fillStyle = isHit ? "#34d399" : "#f87171";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function goG3() {
    showSection("sec-g3", "第 3 / 3 关");
    updateWave();
  }

  function primeStep(x) {
    let c = 0;
    for (let i = 0; i < PRIMES_UP_TO_30.length; i++) {
      if (PRIMES_UP_TO_30[i] <= x) c++;
    }
    return c;
  }

  // Logarithmic integral li(x) for x >= 2.
  // Substitute t = e^u: li(x) = li(2) + ∫_{ln2}^{lnx} e^u/u du, Simpson N=2000.
  // (Old 120-step trapezoid in t-space was up to ~5% off at x=1e5.)
  function realLi(x) {
    if (x <= 2) return 1.04516378;
    const N = 2000;
    const a = Math.LN2, b = Math.log(x);
    const h = (b - a) / N;
    let sum = Math.exp(a) / a + Math.exp(b) / b;
    for (let i = 1; i < N; i++) {
      const u = a + i * h;
      sum += (i % 2 === 1 ? 4 : 2) * Math.exp(u) / u;
    }
    return 1.04516378 + sum * h / 3;
  }

  // Truncated Riemann explicit formula R_k(x) = J_k(x) - 0.5 * J_k(sqrt(x))
  function explicitJ(x, k) {
    if (x < 2) return 0;
    const lnx = Math.log(x);
    let val = realLi(x) - Math.LN2;
    const sqx = Math.sqrt(x);
    for (let i = 0; i < k; i++) {
      const gamma = ZEROS[i];
      const angle = gamma * lnx;
      const den = 0.25 + gamma * gamma;
      // 2 * Re( x^(0.5 + i*gamma) / ((0.5 + i*gamma) * ln x) )
      const numRe = 0.5 * Math.cos(angle) + gamma * Math.sin(angle);
      val -= (2 * sqx / lnx) * (numRe / den);
    }
    return val;
  }

  function riemannExplicitApprox(x, k) {
    let piApprox = explicitJ(x, k);
    if (x >= 4) piApprox -= 0.5 * explicitJ(Math.sqrt(x), k);
    if (x >= 8) piApprox -= (1 / 3) * explicitJ(Math.cbrt(x), k);
    return Math.max(0, piApprox);
  }

  function updateWave() {
    const k = parseInt(byId("harmSlider").value, 10);
    state.harmUsed = Math.max(state.harmUsed, k);
    byId("harmVal").textContent = k === 0 ? "0 个（主项 li(x)-ln2 含素数幂校正）" : (k + " 个零点首项截断示意");

    const fb = byId("g3Feedback");
    if (k === 0) {
      fb.textContent = "当前仅含主项与素数幂数值近似，尚未叠加零点振荡项。往右拖动滑块观察对比！";
    } else if (k < 4) {
      fb.textContent = "已叠加前 " + k + " 个非平凡零点的首项截断近似示意：曲线出现振荡对比，但增加零点项只改变近似形态，不保证处处更接近真实素数计数。";
    } else {
      fb.textContent = "已叠加前 " + k + " 个零点（显式公式首项截断数值近似）：叠加零点项会改变近似曲线形态，在低区间并非单调逼近精确阶梯。";
    }

    const canvas = byId("waveCanvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    for (let px = 0; px <= w; px += 2) {
      const x = 2 + (px / w) * 28;
      const py = h - 20 - (primeStep(x) / 11) * (h - 42);
      if (px === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    for (let px = 0; px <= w; px += 2) {
      const x = 2 + (px / w) * 28;
      const py = h - 20 - (riemannExplicitApprox(x, k) / 11) * (h - 42);
      if (px === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#e5e7eb";
    ctx.font = "11px sans-serif";
    ctx.fillText("橙线：真实素数阶梯 π(x)", 12, 18);
    ctx.fillText("青线：前 " + k + " 个零点显式公式截断近似示意", 12, 34);
  }

  async function finishTest() {
    const zeros = state.capturedZeros.size;
    const total = state.g1Score + zeros; // max 8 + 6 = 14
    let title = "临界线漫步者", rank = "A", desc = "你对素数分布和临界线已经有了直觉，距离听懂黎曼的 8 页论文只差最后一层窗户纸。";
    if (total >= 11) {
      title = "黎曼弦共振师"; rank = "S+";
      desc = "素数雷达敏锐，又精准命中多个零点附近波谷——你天生适合把复杂规律拆成漂亮的模型。";
    } else if (total <= 5) {
      title = "混沌观察员"; rank = "B+";
      desc = "素数本来就擅长伪装，连高斯年轻时也靠手算表找规律；你已经亲手听见了临界线的第一声嗡鸣。";
    }

    byId("resTitle").textContent = "你的数学直觉人格：" + title;
    byId("resDesc").textContent = desc;
    byId("resPrime").textContent = state.g1Score + "/" + G1_TOTAL;
    byId("resZeros").textContent = zeros + "/6";
    byId("resRank").textContent = rank;

    renderShareCard(title, rank, desc, state.g1Score, zeros);
    state.lastResultSummary = "评级 " + rank + "（" + title + "），素数直觉 " + state.g1Score + "/" + G1_TOTAL + "，阈值命中零点附近 " + zeros + "/6（数值近似）。";
    state.aiMessages = [
      {
        role: "system",
        content: "你是一位风趣、擅长用大白话讲数学的小红书「黎曼互动测试」助教。用户刚完成测试：" + state.lastResultSummary + "请用 120 字以内简明回答；说明非平凡零点落在临界线上且零点项与素数分布相关（黎曼猜想尚未证明），不要堆砌公式。"
      }
    ];
    byId("aiReply").classList.add("hidden");
    byId("aiReply").textContent = "";

    const saveBtn = byId("btnDownload");
    if (isXhsContainer()) {
      saveBtn.textContent = "正在检测客户端版本…";
    } else {
      saveBtn.textContent = "保存结果卡片（点击下载）";
    }

    if (window.xhs && window.xhs.AI) {
      byId("aiStatus").textContent = "小红书平台 AI 已就绪；未开通白名单时，下面的解读按你的成绩本地生成。";
    } else {
      byId("aiStatus").textContent = "当前为普通浏览器预览，下面的解读按你的三关成绩本地生成；小红书 App 开通白名单后可调用平台 AI 追问。";
    }
    if (isXhsContainer() && typeof window.xhs.miniTool.postNote === "function") {
      byId("btnPostNote").classList.remove("hidden");
    } else {
      byId("btnPostNote").classList.add("hidden");
    }
    showSection("sec-res", "测试完成");

    if (isXhsContainer()) {
      const verCode = await getClientVersionCode(2500);
      if (verCode === null || verCode < 9420) {
        saveBtn.textContent = "当前版本暂不支持相册保存（需 9.42+）";
      } else {
        saveBtn.textContent = "保存结果卡片到系统相册";
      }
    }
  }

  function renderShareCard(title, rank, desc, g1, zeros) {
    const c = byId("shareCanvas");
    const ctx = c.getContext("2d");
    const W = c.width, H = c.height;

    ctx.fillStyle = "#f6f1e7";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "#1f242d";
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    ctx.fillStyle = "#b45309";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("RIEMANN HYPOTHESIS · 1859", 60, 86);

    ctx.fillStyle = "#1f242d";
    ctx.font = "bold 46px Georgia, serif";
    ctx.fillText(title, 60, 162);

    ctx.fillStyle = "#0f766e";
    ctx.fillRect(60, 198, 150, 56);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("评级 " + rank, 88, 236);

    ctx.fillStyle = "#141821";
    ctx.fillRect(60, 290, W - 120, 260);
    ctx.beginPath();
    for (let x = 0; x <= W - 120; x += 3) {
      const t = 10 + (x / (W - 120)) * 28;
      const m = zetaMag(0.5, t);
      const y = 510 - Math.min(m, 2.4) * 78;
      if (x === 0) ctx.moveTo(60 + x, y);
      else ctx.lineTo(60 + x, y);
    }
    ctx.strokeStyle = "#2dd4bf";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#9ca3af";
    ctx.font = "20px sans-serif";
    ctx.fillText("σ = 0.50 临界线 |ζ(s)| 数值近似轨迹", 82, 330);

    ctx.fillStyle = "#1f242d";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("素数直觉：" + g1 + " / " + G1_TOTAL, 60, 620);
    ctx.fillText("阈值命中：" + zeros + " / 6", 360, 620);

    ctx.fillStyle = "#374151";
    ctx.font = "26px sans-serif";
    let line = "", y = 695;
    for (let i = 0; i < desc.length; i++) {
      line += desc[i];
      if (ctx.measureText(line).width > W - 130) {
        ctx.fillText(line, 60, y);
        line = "";
        y += 42;
      }
    }
    if (line) ctx.fillText(line, 60, y);

    ctx.fillStyle = "#6b7280";
    ctx.font = "20px sans-serif";
    ctx.fillText("小红书「黎曼互动测试」小工具 · Moricex", 60, H - 64);

    state.lastDataUrl = c.toDataURL("image/png");
    byId("shareImg").src = state.lastDataUrl;
  }

  async function getTempImagePath() {
    if (!state.lastDataUrl) return null;
    const mt = window.xhs && window.xhs.miniTool;
    if (!mt) return null;
    if (typeof mt.writeTempFile === "function") {
      try {
        const res = await mt.writeTempFile({ data: state.lastDataUrl });
        if (res && res.filePath) return res.filePath;
      } catch (e) {
        // fallback to data URL below
      }
    }
    return state.lastDataUrl;
  }

  async function downloadCard() {
    if (!state.lastDataUrl) return;
    if (isXhsContainer()) {
      const mt = window.xhs.miniTool;
      const verCode = await getClientVersionCode();
      if (verCode === null || verCode < 9420 || typeof mt.saveImageToPhotosAlbum !== "function") {
        if (typeof window.alert === "function") {
          window.alert("当前小红书客户端版本未知或低于 9.42，暂不支持相册保存接口，请升级客户端后重试。");
        }
        return;
      }
      try {
        const filePath = await getTempImagePath();
        await mt.saveImageToPhotosAlbum({ filePath: filePath || state.lastDataUrl });
        if (typeof window.alert === "function") {
          window.alert("结果卡已保存到系统相册");
        }
      } catch (e) {
        if (typeof window.alert === "function") {
          window.alert("保存相册失败：" + ((e && (e.errMsg || e.message)) || "请检查相册权限后重试"));
        }
      }
      return;
    }
    // Pure external browser preview only (never reachable inside window.xhs.miniTool)
    const a = document.createElement("a");
    a.href = state.lastDataUrl;
    a.download = "riemann-intuition-card.png";
    a.click();
  }

  async function postNote() {
    if (!isXhsContainer()) return;
    const mt = window.xhs.miniTool;
    if (typeof mt.postNote !== "function") return;
    try {
      const filePath = await getTempImagePath();
      const imageUrl = filePath || state.lastDataUrl;
      const verCode = await getClientVersionCode();
      const payload = {
        title: "测出我的黎曼数学直觉人格！",
        content: "刚在「黎曼互动测试」体验了三关：ζ 函数的非平凡零点落在临界线上，零点项的叠加与素数分布相关（黎曼猜想至今尚未被证明）。"
      };
      if (verCode !== null && verCode >= 9430) {
        payload.pageType = "photo_publish";
      }
      if (imageUrl) {
        payload.mediaInfo = {
          image_resources: [{ url: imageUrl }]
        };
      }
      await mt.postNote(payload);
    } catch (e) {
      if (typeof window.alert === "function") {
        window.alert("唤起发布页失败：" + ((e && (e.errMsg || e.message)) || "请稍后重试"));
      }
    }
  }

  // 本地解读：按用户刚跑完的三关成绩即时生成，不是固定一句话。
  // 平台 AI（小红书白名单开通后）仍优先走 askAi 里的在线通道。
  function scoreSummaryLine() {
    return "你这次素数直觉答对 " + state.g1Score + " / " + G1_TOTAL + "，临界线附近命中 " + state.capturedZeros.size + " / 6 个零点位置。";
  }

  function localInterpretation(q) {
    const head = "【按你的成绩生成的本地解读】\n" + scoreSummaryLine() + "\n";
    if (q.indexOf("关系") !== -1 || q.indexOf("临界线") !== -1 || q.indexOf("零点") !== -1) {
      let tail;
      if (state.g1Score >= 6) {
        tail = "你第 1 关答对大半，说明你对“看起来像素数、其实能拆开”的数已经有警觉了。素数分布正是靠这种警觉在积累：显式公式里，每一个临界线上的非平凡零点都对应一道振荡波，叠加起来就能描出素数阶梯的大致形状——但这只是近似；“所有非平凡零点都在 σ = 0.50 这条线上”本身就是还没被证明的黎曼猜想。";
      } else if (state.capturedZeros.size >= 3) {
        tail = "你第 2 关命中了 " + state.capturedZeros.size + " 个零点附近位置，临界线的感觉已经摸到了。素数阶梯看似随机跳变，但在显式公式中，临界线上的非平凡零点项会对应一组振荡波；叠加这些零点项的截断近似曲线与素数分布相关（有限项叠加并不保证处处更贴近精确阶梯）。而“所有非平凡零点都在 σ = 0.50 临界线上”正是尚未被证明的黎曼猜想。";
      } else {
        tail = "你这次第 1 关答对 " + state.g1Score + " / " + G1_TOTAL + "，第 2 关命中 " + state.capturedZeros.size + " / 6——素数本来就擅长伪装，连高斯年轻时也是靠手算表找规律。简单说：素数阶梯看似随机，但在显式公式里，临界线上的非平凡零点每一项都对应一道振荡波，叠加起来就能描出素数分布的大致形状；而“所有非平凡零点都在 σ = 0.50 这条线上”就是还没被证明的黎曼猜想。";
      }
      return head + tail;
    }
    if (q.indexOf("直觉题") !== -1 || q.indexOf("出题") !== -1 || q.indexOf("再出") !== -1 || q.indexOf("一道") !== -1) {
      const item = QUICK_BANK[Math.floor(Math.random() * QUICK_BANK.length)];
      return head + "【本地直觉题】考你一个：下面这些数里，哪个才是真正的素数？——" + item.nums.join("、") + "。\n答案：" + item.prime + "。" + item.note;
    }
    return head + "素数和零点的关系一句话：显式公式把素数分布写成了主项加上一串来自临界线上非平凡零点的振荡项；零点的位置决定了素数阶梯的起伏，而“所有非平凡零点都在 σ = 0.50 上”就是尚未被证明的黎曼猜想。想多练的话，点上面“再出一道直觉题”，或者回第 1 关再测一次。";
  }

  async function askAi(questionText) {
    const q = (questionText || "").trim();
    if (!q) return;
    const replyEl = byId("aiReply");
    const sendBtn = byId("btnAiSend");
    replyEl.classList.remove("hidden");

    const ai = window.xhs && window.xhs.AI;
    if (!ai || typeof ai.createModel !== "function") {
      replyEl.textContent = localInterpretation(q);
      return;
    }

    sendBtn.disabled = true;
    replyEl.textContent = "解读生成中…";
    try {
      if (!state.aiMessages) state.aiMessages = [];
      state.aiMessages.push({ role: "user", content: q });
      const windowMsgs = state.aiMessages.length > 1
        ? [state.aiMessages[0]].concat(state.aiMessages.slice(1).slice(-16))
        : state.aiMessages;
      const model = ai.createModel("deepseek-v4-flash");
      const res = await model.generateText({
        messages: windowMsgs,
        max_output_tokens: 600,
        temperature: 0.7
      });
      const text = (res && res.choices && res.choices[0] && res.choices[0].message && res.choices[0].message.content) || localInterpretation(q);
      state.aiMessages.push({ role: "assistant", content: text });
      replyEl.textContent = text;
    } catch (err) {
      const code = (err && (err.errCode || err.errMsg)) || "未知错误";
      if (String(code).indexOf("AI_NOT_ALLOWED") !== -1) {
        replyEl.textContent = "（平台 AI 尚在白名单审核中，已切换本地解读）\n" + localInterpretation(q);
      } else if (String(code).indexOf("AI_QUOTA_EXCEEDED") !== -1) {
        replyEl.textContent = "（今日平台 AI 额度已用完，已切换本地解读）\n" + localInterpretation(q);
      } else if (String(code).indexOf("AI_CONTENT_BLOCKED") !== -1) {
        replyEl.textContent = "这个问题未能通过内容安全检查，换个数学问题试试吧。";
      } else {
        replyEl.textContent = "（平台 AI 暂不可用：" + code + "，已切换本地解读）\n" + localInterpretation(q);
      }
    } finally {
      sendBtn.disabled = false;
    }
  }

  // 素数检测器：纯本地真算。试除法上限 1e12（sqrt ≤ 1e6，素数表懒加载筛出）。
  var CHECK_MAX = 1e12;
  var SIEVE_LIMIT = 1e6;
  var primeListCache = null;

  function getPrimeList() {
    if (primeListCache) return primeListCache;
    var sieve = new Uint8Array(SIEVE_LIMIT + 1);
    var primes = [];
    var i, j;
    for (i = 2; i <= SIEVE_LIMIT; i++) {
      if (!sieve[i]) {
        primes.push(i);
        if (i * i <= SIEVE_LIMIT) {
          for (j = i * i; j <= SIEVE_LIMIT; j += i) sieve[j] = 1;
        }
      }
    }
    primeListCache = primes;
    return primes;
  }

  function smallestFactor(n) {
    var primes = getPrimeList();
    for (var i = 0; i < primes.length; i++) {
      var p = primes[i];
      if (p * p > n) break;
      if (n % p === 0) return p;
    }
    return 0;
  }

  function isPrimeNum(n) {
    return n >= 2 && smallestFactor(n) === 0;
  }

  function factorizeNum(n) {
    var factors = [];
    var m = n;
    var primes = getPrimeList();
    for (var i = 0; i < primes.length && primes[i] * primes[i] <= m; i++) {
      var p = primes[i];
      while (m % p === 0) {
        factors.push(p);
        m = m / p;
      }
    }
    if (m > 1) factors.push(m);
    return factors;
  }

  function primeOrdinal(n) {
    if (n > SIEVE_LIMIT) return null;
    var primes = getPrimeList();
    var lo = 0, hi = primes.length;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (primes[mid] <= n) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function nearestPrime(n, dir) {
    var c = n + dir;
    if (dir > 0 && c < 2) c = 2;
    var steps = 0;
    while (c >= 2 && steps < 10000) {
      if (c === 2 || c % 2 !== 0) {
        if (isPrimeNum(c)) return c;
      }
      c += dir;
      steps++;
    }
    return null;
  }

  function checkPrime() {
    var inp = byId("primeInput");
    var replyEl = byId("primeReply");
    var raw = (inp.value || "").replace(/[\s,，_]/g, "");
    replyEl.classList.remove("hidden");
    if (!/^-?\d+$/.test(raw)) {
      replyEl.textContent = "请输入一个整数（比如 2027、1009、2047），不要带小数点或字母。";
      return;
    }
    var n = Number(raw);
    if (!isFinite(n) || Math.floor(n) !== n) {
      replyEl.textContent = "请输入一个整数。";
      return;
    }
    if (n < 0) {
      replyEl.textContent = n + " 是负数，素性只对正整数讨论；试试它的绝对值 " + Math.abs(n) + "？";
      return;
    }
    if (n === 0 || n === 1) {
      replyEl.textContent = n + " 既不是素数也不是合数——素数从 2 开始。";
      return;
    }
    if (n > CHECK_MAX) {
      replyEl.textContent = "这个数太大了（>" + CHECK_MAX.toLocaleString("en-US") + "），检测器只支持到 10^12，换个小点的数试试。";
      return;
    }
    var prev = nearestPrime(n, -1);
    var next = nearestPrime(n, 1);
    var neighborLine = "离它最近的素数：" + (prev === null ? "下方没有（它就是最小的素数 2）" : "下 " + prev) + " / " + (next === null ? "上方未找到" : "上 " + next) + "。";
    if (isPrimeNum(n)) {
      var lines = "✓ " + n + " 是素数" + (n === 2 ? "，也是唯一的偶素数" : "") + "。";
      var ord = primeOrdinal(n);
      if (ord !== null) lines += "\n它是第 " + ord + " 个素数。";
      lines += "\n" + neighborLine;
      replyEl.textContent = lines;
      return;
    }
    var factors = factorizeNum(n);
    var line = "✗ " + n + " 不是素数：" + n + " = " + factors.join(" × ") + "。";
    if (factors.length === 2 && factors[0] !== factors[1]) {
      line += "\n它正好是两个不同素数的乘积——第 1 关里的诱饵大多就是这种数。";
    }
    line += "\n" + neighborLine;
    replyEl.textContent = line;
  }

  // 素数计数 π(x)：复用已有的素数表（primeOrdinal 即 π(n)）与 li(x) 近似。
  var PI_MAX = 1e6;

  function countPi() {
    var inp = byId("piInput");
    var replyEl = byId("piReply");
    var raw = (inp.value || "").replace(/[\s,，_]/g, "");
    replyEl.classList.remove("hidden");
    if (!/^\d+$/.test(raw)) {
      replyEl.textContent = "请输入一个正整数（比如 100、1000、100000）。";
      return;
    }
    var x = Number(raw);
    if (x < 2) {
      replyEl.textContent = "x 要 ≥ 2 才有素数可数；π(2) = 1，只有素数 2。";
      return;
    }
    if (x > PI_MAX) {
      replyEl.textContent = "这个数太大了（> 1,000,000），计数器只支持到 10^6，换个小点的数试试。";
      return;
    }
    var pi = primeOrdinal(x);
    var li = realLi(x);
    var diff = li - pi;
    var lines = "π(" + x + ") = " + pi + "：≤ " + x + " 一共 " + pi + " 个素数。";
    lines += "\nli(" + x + ") 近似 ≈ " + li.toFixed(2) + "，比真值" + (diff >= 0 ? "多 " : "少 ") + Math.abs(diff).toFixed(2) + "。";
    if (x <= 100) {
      var primes = getPrimeList().filter(function (p) { return p <= x; });
      lines += "\n它们是：" + primes.join("、") + "。";
    }
    if (x === 100) {
      lines += "\n100 以内 25 个素数是能手数出来的——不信就一个个数。";
    }
    replyEl.textContent = lines;
  }

  // ζ(s) 前 N 项部分和（现场验算用，N=10000）
  function zetaPartialSum(s, N) {
    var sum = 0;
    for (var n = 1; n <= N; n++) {
      sum += 1 / Math.pow(n, s);
    }
    return sum;
  }

  function showZeta(s) {
    var replyEl = byId("zetaReply");
    replyEl.classList.remove("hidden");
    var N = 10000;
    var part = zetaPartialSum(s, N);
    var lines = "";
    if (s === 2) {
      var exact = Math.PI * Math.PI / 6;
      lines = "ζ(2) = π²/6 ≈ " + exact.toFixed(8) + "。";
      lines += "\n前 " + N + " 项部分和 = " + part.toFixed(8) + "，只差 " + (exact - part).toFixed(5) + "——1/n² 收敛得慢，尾巴还剩一点。";
      lines += "\n这是欧拉 1735 年解出的巴塞尔问题：全体正整数平方的倒数和，正好是 π²/6。";
    } else if (s === 4) {
      var exact4 = Math.pow(Math.PI, 4) / 90;
      lines = "ζ(4) = π⁴/90 ≈ " + exact4.toFixed(8) + "。";
      lines += "\n前 " + N + " 项部分和 = " + part.toFixed(8) + "，小数点后 12 位都对上了——1/n⁴ 收敛快得多。";
    } else if (s === 6) {
      var exact6 = Math.pow(Math.PI, 6) / 945;
      lines = "ζ(6) = π⁶/945 ≈ " + exact6.toFixed(8) + "。";
      lines += "\n前 " + N + " 项部分和 = " + part.toFixed(8) + "，几乎分毫不差。";
    } else if (s === 3) {
      lines = "ζ(3) ≈ 1.20205690，没有 π 的简洁公式，这叫阿佩里常数。";
      lines += "\n前 " + N + " 项部分和 = " + part.toFixed(8) + "。";
      lines += "\n1978 年罗歇·阿佩里证明了它是个无理数——花了 200 多年才知道它不是分数。";
    }
    replyEl.textContent = lines;
  }

  // 素数间隙：给定区间 [a, b]（2..10^6），现场找最大相邻素数间隙。
  // 预设区间已用 Python 筛验算：[2,100] 间隙 8（89→97）；[100,1000] 间隙 20（887→907）；
  // [1000,10000] 间隙 36（9551→9587）；[10000,100000] 间隙 72（31397→31469）；
  // [100000,1000000] 间隙 114（492113→492227）。
  function findGap() {
    var inpA = byId("gapInputA");
    var inpB = byId("gapInputB");
    var replyEl = byId("gapReply");
    var rawA = (inpA.value || "").replace(/[\s,，_]/g, "");
    var rawB = (inpB.value || "").replace(/[\s,，_]/g, "");
    replyEl.classList.remove("hidden");
    if (!/^\d+$/.test(rawA) || !/^\d+$/.test(rawB)) {
      replyEl.textContent = "起点和终点都要填正整数（比如起点 1000、终点 10000）。";
      return;
    }
    var a = Number(rawA), b = Number(rawB);
    if (a > b) { var tmp = a; a = b; b = tmp; }
    if (a < 2) a = 2;
    if (b > PI_MAX) {
      replyEl.textContent = "终点太大了（> 1,000,000），间隙搜索只支持到 10^6，换个小点的区间试试。";
      return;
    }
    var primes = getPrimeList();
    var prev = null, bestGap = 0, bestU = 0, bestV = 0, count = 0;
    for (var i = 0; i < primes.length; i++) {
      var p = primes[i];
      if (p < a) continue;
      if (p > b) break;
      count++;
      if (prev !== null && p - prev > bestGap) {
        bestGap = p - prev; bestU = prev; bestV = p;
      }
      prev = p;
    }
    if (count < 2) {
      replyEl.textContent = "这个区间里素数不到 2 个，算不出间隙；把区间拉大一点试试。";
      return;
    }
    var lines = "在 [" + a + ", " + b + "] 里一共 " + count + " 个素数。";
    lines += "\n最大间隙是 " + bestGap + "，出现在 " + bestU + " 和 " + bestV + " 之间——中间 " + (bestGap - 1) + " 个数全是合数。";
    lines += "\n顺便：想造多大的间隙都行——5!+2=122、5!+3=123、5!+4=124、5!+5=125，连续 4 个全是合数；n!+2 到 n!+n 永远全是合数，所以素数间隙可以任意大。";
    replyEl.textContent = lines;
  }

  // 素数定理对照：π(x) 与 x/ln x 的比值（精确算术，无近似误差）。
  // 参考值已用 Python 验算：x=100 比值 1.1513；x=200 比值 1.2186；x=1000 比值 1.1605；
  // x=10000 比值 1.1320；x=100000 比值 1.1043；x=1000000 比值 1.0845。
  // 注意比值不是单调的：小范围里会在 1.1 上下晃，大趋势才慢慢往 1 靠。
  function calcPnt() {
    var inp = byId("pntInput");
    var replyEl = byId("pntReply");
    var raw = (inp.value || "").replace(/[\s,，_]/g, "");
    replyEl.classList.remove("hidden");
    if (!/^\d+$/.test(raw)) {
      replyEl.textContent = "请输入一个正整数（比如 100、1000、100000）。";
      return;
    }
    var x = Number(raw);
    if (x < 2) {
      replyEl.textContent = "x 要 ≥ 2 才有素数可数；π(2) = 1，只有素数 2。";
      return;
    }
    if (x > PI_MAX) {
      replyEl.textContent = "这个数太大了（> 1,000,000），对照只支持到 10^6，换个小点的数试试。";
      return;
    }
    var pi = primeOrdinal(x);
    var approx = x / Math.log(x);
    var ratio = pi / approx;
    var lines = "π(" + x + ") = " + pi + "；x/ln x ≈ " + approx.toFixed(2) + "。";
    lines += "\n比值 π(x) ÷ (x/ln x) = " + ratio.toFixed(4) + "。";
    lines += "\n比值在 1.1 上下晃：100 时 1.1513，200 时 1.2186，1000 时 1.1605；但大趋势是往 1 靠，一百万时 1.0845。素数定理说的就是这个比值最终会趋近 1，只不过爬得非常慢，路上还会上下晃，不是单调的。";
    replyEl.textContent = lines;
  }

  function init() {
    byId("btnStart").addEventListener("click", startTest);
    byId("g1NextBtn").addEventListener("click", nextG1);
    byId("sigmaSlider").addEventListener("input", updateZeta);
    byId("tSlider").addEventListener("input", updateZeta);
    byId("g2NextBtn").addEventListener("click", goG3);
    byId("harmSlider").addEventListener("input", updateWave);
    byId("btnFinish").addEventListener("click", finishTest);
    byId("btnDownload").addEventListener("click", downloadCard);
    byId("btnPostNote").addEventListener("click", postNote);
    byId("btnAiSend").addEventListener("click", function () {
      const inp = byId("aiInput");
      askAi(inp.value);
      inp.value = "";
    });
    const chips = document.querySelectorAll(".ai-chip");
    for (let i = 0; i < chips.length; i++) {
      chips[i].addEventListener("click", function () {
        askAi(this.getAttribute("data-q"));
      });
    }
    byId("btnRestart").addEventListener("click", function () {
      showSection("sec-intro", "准备出发");
    });
    byId("btnPrimeCheck").addEventListener("click", checkPrime);
    byId("primeInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") checkPrime();
    });
    byId("btnPiCount").addEventListener("click", countPi);
    byId("piInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") countPi();
    });
    const piChips = document.querySelectorAll("[data-pi]");
    for (let i = 0; i < piChips.length; i++) {
      piChips[i].addEventListener("click", function () {
        byId("piInput").value = this.getAttribute("data-pi");
        countPi();
      });
    }
    const zetaChips = document.querySelectorAll("[data-zeta]");
    for (let i = 0; i < zetaChips.length; i++) {
      zetaChips[i].addEventListener("click", function () {
        showZeta(parseInt(this.getAttribute("data-zeta"), 10));
      });
    }
    byId("btnGapFind").addEventListener("click", findGap);
    byId("gapInputA").addEventListener("keydown", function (e) {
      if (e.key === "Enter") findGap();
    });
    byId("gapInputB").addEventListener("keydown", function (e) {
      if (e.key === "Enter") findGap();
    });
    const gapChips = document.querySelectorAll("[data-gap]");
    for (let i = 0; i < gapChips.length; i++) {
      gapChips[i].addEventListener("click", function () {
        const parts = this.getAttribute("data-gap").split(",");
        byId("gapInputA").value = parts[0];
        byId("gapInputB").value = parts[1];
        findGap();
      });
    }
    byId("btnPntCalc").addEventListener("click", calcPnt);
    byId("pntInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") calcPnt();
    });
    const pntChips = document.querySelectorAll("[data-pnt]");
    for (let i = 0; i < pntChips.length; i++) {
      pntChips[i].addEventListener("click", function () {
        byId("pntInput").value = this.getAttribute("data-pnt");
        calcPnt();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
