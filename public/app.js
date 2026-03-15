const LS_KEY = "suneung_server_pwa_v1";
let state = {
  entries: [],
  selectedClusterId: null,
  images: [],
  server: { ok: false, hasApiKey: false, model: "" },
};

const SEED = [
  {
    id:"seed1",
    date:new Date().toISOString().slice(0,10),
    subject:"물리",
    chapter:"힘과 운동",
    exam:"수능 대비",
    problemText:"물리 · 힘과 운동 / 경사면 위 물체의 가속도를 구하는 문제",
    noteText:"중력 성분을 나눴지만 수직항력 방향을 반대로 해석함",
    images:[],
    analysis:{problemSummary:"물리 · 힘과 운동 / 경사면 위 물체의 가속도를 구하는 문제",solvingSummary:"중력 성분을 나눈 뒤 바로 식을 세움",wrongPoint:"힘의 방향을 먼저 정리하지 않아 부호가 뒤집힘",errorType:"식 세우기 오류",patternTag:"힘 방향/부호 처리 실수",reviewPoint:"자유물체도 → 방향 표시 → 식 세우기 순서를 지킬 것"},
    reviewed:false
  }
];

function $(id){ return document.getElementById(id); }
function esc(s){ return (s||"").replace(/[&<>"]/g,m=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[m])); }
function fmtDate(v){ try{ return new Date(v).toLocaleDateString("ko-KR",{year:"numeric",month:"short",day:"numeric"});}catch{return v;} }

function load(){
  const raw = localStorage.getItem(LS_KEY);
  state.entries = raw ? JSON.parse(raw) : SEED.slice();
}
function persist(){ localStorage.setItem(LS_KEY, JSON.stringify(state.entries)); renderAll(); }
function resetForm(){
  state.images = [];
  $("imagePreview").innerHTML = "";
  $("cameraInput").value = "";
  $("galleryInput").value = "";
  $("f_date").value = new Date().toISOString().slice(0,10);
  $("f_subject").value = "";
  $("f_chapter").value = "";
  $("f_exam").value = "";
  $("f_problemHint").value = "";
  $("f_noteHint").value = "";
  $("f_problem").value = "";
  $("f_solution").value = "";
  $("f_errorType").value = "개념 혼동";
  $("f_pattern").value = "";
  $("f_wrong").value = "";
  $("f_review").value = "";
}
function activateTab(id){
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active", t.dataset.tab===id));
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active", v.id===id));
}
document.querySelectorAll(".tab").forEach(t=>t.addEventListener("click", ()=>activateTab(t.dataset.tab)));

function renderStats(){
  const cs = clusters(state.entries);
  const reviewed = state.entries.filter(e=>e.reviewed).length;
  const todayN = state.entries.filter(e=>e.date===new Date().toISOString().slice(0,10)).length;
  const data = [
    ["전체 오답", `${state.entries.length}개`, "누적 저장 기준"],
    ["오늘 등록", `${todayN}개`, "오늘 날짜 기준"],
    ["복습 완료", `${reviewed}개`, "체크 처리된 항목"],
    ["반복 유형 TOP", cs[0] ? cs[0].clusterName : "없음", cs[0] ? `${cs[0].entries.length}회 반복` : "데이터 없음"],
  ];
  $("stats").innerHTML = data.map(([t,v,s])=>`<div class="card"><div class="stat-title">${esc(t)}</div><div class="stat-value">${esc(v)}</div><div class="muted">${esc(s)}</div></div>`).join("");
}
function renderRecent(){
  $("recentList").innerHTML = state.entries.slice(0,5).map(e=>`
    <div class="item">
      <div class="pills"><span class="pill blue">${esc(e.subject)}</span><span class="pill">${esc(e.analysis.patternTag)}</span><span class="muted">${esc(fmtDate(e.date))}</span></div>
      <h4>${esc(e.analysis.problemSummary)}</h4>
      <div class="muted">${esc(e.analysis.wrongPoint)}</div>
    </div>`).join("") || '<div class="muted">저장된 오답이 없습니다.</div>';
  const top = clusters(state.entries).slice(0,5);
  $("clusterTop").innerHTML = top.map(c=>`
    <div class="item">
      <div class="pills"><span class="pill blue">${esc(c.subject)}</span><span class="pill amber">${c.entries.length}회</span></div>
      <h4>${esc(c.clusterName)}</h4>
      <div class="muted">${esc(c.wrong)}</div>
    </div>`).join("") || '<div class="muted">유형 데이터가 없습니다.</div>';
}
function renderTimeline(){
  const groups = {};
  state.entries.forEach(e=>{ (groups[e.date] ||= []).push(e); });
  const sorted = Object.entries(groups).sort((a,b)=> a[0] < b[0] ? 1 : -1);
  $("timelineList").innerHTML = sorted.map(([date, arr])=>`
    <div class="item">
      <div class="pills"><span class="pill">${esc(fmtDate(date))}</span><span class="pill amber">${arr.length}개</span></div>
      ${arr.map(e=>`<div class="item" style="margin-top:10px"><div class="pills"><span class="pill blue">${esc(e.subject)}</span><span class="pill">${esc(e.analysis.patternTag)}</span></div><h4>${esc(e.analysis.problemSummary)}</h4><div class="muted">${esc(e.analysis.wrongPoint)}</div></div>`).join("")}
    </div>`).join("") || '<div class="muted">저장된 오답이 없습니다.</div>';
}
function clusters(entries){
  const map = {};
  entries.forEach(e=>{
    const id = `${e.subject}__${e.analysis.patternTag}`;
    if(!map[id]) map[id] = { id, subject:e.subject, clusterName:e.analysis.patternTag, errorType:e.analysis.errorType, wrong:e.analysis.wrongPoint, review:e.analysis.reviewPoint, entries:[] };
    map[id].entries.push(e);
  });
  return Object.values(map).sort((a,b)=> b.entries.length - a.entries.length);
}
function practiceQuestions(cluster, n){
  const bank = {
    "힘 방향/부호 처리 실수":[
      "경사면 위 물체의 가속도를 구하되, 힘의 방향을 먼저 표시하세요.",
      "엘리베이터 문제에서 수직항력과 중력의 관계를 정리하세요.",
      "마찰력 방향을 확인한 뒤 순힘을 계산하세요.",
      "도르래 문제에서 각 물체의 운동 방향을 먼저 정하세요.",
      "원운동 최고점과 최저점의 힘 방향을 구분하세요."
    ],
    "조건 하나 빼먹음":[
      "등차수열에서 마지막 항 조건까지 반영해 일반항을 구하세요.",
      "정의역 조건을 확인하고 함수 값을 구하세요.",
      "확률 문제에서 중복되지 않는 경우만 세세요.",
      "절댓값 방정식의 해가 범위 안에 있는지 확인하세요.",
      "삼각형 조건을 모두 반영해 각을 구하세요."
    ]
  };
  const arr = bank[cluster.clusterName] || ["같은 유형 연습문제 1","같은 유형 연습문제 2","같은 유형 연습문제 3","같은 유형 연습문제 4","같은 유형 연습문제 5"];
  return Array.from({length:n},(_,i)=> arr[i % arr.length]);
}
function renderClusters(){
  const cs = clusters(state.entries);
  $("clusterList").innerHTML = cs.map(c=>`
    <button class="item" style="text-align:left" onclick="window.showCluster('${c.id}')">
      <div class="pills"><span class="pill blue">${esc(c.subject)}</span><span class="pill amber">${c.entries.length}회</span></div>
      <h4>${esc(c.clusterName)}</h4>
      <div class="muted">${esc(c.wrong)}</div>
    </button>`).join("") || '<div class="muted">유형 데이터가 없습니다.</div>';
}
window.showCluster = function(id){
  const c = clusters(state.entries).find(x=>x.id===id);
  if(!c) return;
  $("clusterDetail").innerHTML = `
    <div class="pills"><span class="pill blue">${esc(c.subject)}</span><span class="pill amber">${c.entries.length}회</span><span class="pill green">${esc(c.errorType)}</span></div>
    <h3 style="font-size:28px;margin:14px 0 8px">${esc(c.clusterName)}</h3>
    <div class="info">공통 실수: ${esc(c.wrong)}</div>
    <div class="info" style="background:#ecfdf5;border-color:#bbf7d0;color:#166534;margin-top:10px">복습 포인트: ${esc(c.review)}</div>
    <div class="actions" style="margin-top:14px">
      <button class="btn primary" onclick="window.renderPractice('${id}',5)">이 유형 문제 5개 더 보기</button>
      <button class="btn secondary" onclick="window.renderPractice('${id}',10)">이 유형 문제 10개 더 보기</button>
    </div>
    <div id="practiceBox"></div>
    <div class="list" style="margin-top:14px">
      ${c.entries.map(e=>`<div class="item"><div class="muted">${esc(fmtDate(e.date))}</div><h4>${esc(e.analysis.problemSummary)}</h4><div class="muted">${esc(e.analysis.wrongPoint)}</div></div>`).join("")}
    </div>
  `;
}
window.renderPractice = function(id, n){
  const c = clusters(state.entries).find(x=>x.id===id);
  if(!c) return;
  const qs = practiceQuestions(c,n);
  document.getElementById("practiceBox").innerHTML = `
    <div class="card" style="margin-top:14px;background:#f8fafc">
      <div class="muted">AUTO PRACTICE SET</div>
      <h4 style="font-size:24px;margin:8px 0">${esc(c.clusterName)} · ${n}문제</h4>
      <div class="list">
        ${qs.map((q,i)=>`<div class="item"><div class="pill">${i+1}번</div><h4>${esc(q)}</h4><div class="muted">복습 가이드: ${esc(c.review)}</div></div>`).join("")}
      </div>
    </div>`;
}
function renderPrint(){
  const s = $("p_start").value, e = $("p_end").value;
  if(!s || !e){ $("printPreview").innerHTML = '<div class="muted">범위를 선택하세요.</div>'; return; }
  const arr = state.entries.filter(x=>x.date >= s && x.date <= e);
  $("printPreview").innerHTML = `
    <div class="item">
      <h4 style="font-size:24px">${esc(s)} ~ ${esc(e)} 오답 시트</h4>
      <div class="list">${arr.map((x,i)=>`<div class="item"><div class="pills"><span class="pill">${i+1}번</span><span class="pill blue">${esc(x.subject)}</span></div><h4>${esc(x.analysis.problemSummary)}</h4><div class="muted">틀린 핵심: ${esc(x.analysis.wrongPoint)}</div><div class="muted" style="margin-top:8px">다시 풀기 메모칸</div></div>`).join("") || '<div class="muted">해당 범위 오답이 없습니다.</div>'}</div>
    </div>`;
}
async function fileToDataUrl(file){
  return await new Promise((resolve,reject)=>{
    const r = new FileReader();
    r.onload = ()=>resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
async function handleFiles(files){
  const arr = Array.from(files || []);
  if(!arr.length) return;
  const imgs = [];
  for(const file of arr){
    const src = await fileToDataUrl(file);
    imgs.push({ name: file.name, src });
  }
  state.images = imgs;
  $("imagePreview").innerHTML = imgs.map((img,i)=>`<div class="thumb"><img src="${img.src}" alt=""><div class="cap">사진 ${i+1}</div></div>`).join("");
}
async function healthCheck(){
  try{
    const res = await fetch("/api/health");
    const data = await res.json();
    state.server = data;
    $("serverStatus").innerHTML = data.hasApiKey
      ? `서버 연결 완료 · 모델: <b>${esc(data.model)}</b> · 실제 이미지 분석 사용 가능`
      : `서버 연결 완료 · Gemini 분석 준비됨.`;
  }catch{
    $("serverStatus").textContent = "서버에 연결되지 않았습니다. npm install 후 npm start 로 실행해 주세요.";
  }
}
async function analyzeImage(){
  if(!state.images.length){
    alert("먼저 카메라 촬영 또는 갤러리 불러오기로 사진을 넣어주세요.");
    return;
  }
  $("analyzeBtn").disabled = true;
  $("analyzeBtn").textContent = "분석 중...";
  try{
    const res = await fetch("/api/analyze-image", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({
        images: state.images.map(x=>x.src),
        problemHint: $("f_problemHint").value.trim(),
        noteHint: $("f_noteHint").value.trim(),
      })
    });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error || "분석 실패");
      const a = data.analysis || data || {};
      $("f_subject").value = a.subject || "";
      $("f_chapter").value = a.chapter || "";
      $("f_exam").value = a.exam || "";
      $("f_problem").value = a.problemSummary || "";
      $("f_solution").value = a.solvingSummary || "";
      $("f_wrong").value = a.wrongPoint || "";
      $("f_errorType").value = a.errorType || "검토 부족";
      $("f_pattern").value = a.patternTag || "";
      $("f_review").value = a.reviewPoint || "";
    $("f_review").value = (a||{}).reviewPoint || "";
  }catch(err){
    alert(err.message);
  }finally{
    $("analyzeBtn").disabled = false;
    $("analyzeBtn").textContent = "AI 이미지 분석";
  }
}
function saveEntry(){
  const subject = $("f_subject").value;
  if(!subject || !$("f_problem").value.trim()){
    alert("AI 이미지 분석을 먼저 실행하거나, 과목과 문제 요약을 채워주세요.");
    return;
  }
  const entry = {
    id: "e" + Date.now(),
    date: $("f_date").value || new Date().toISOString().slice(0,10),
    subject,
    chapter: $("f_chapter").value.trim(),
    exam: $("f_exam").value.trim(),
    problemText: $("f_problem").value.trim(),
    noteText: $("f_solution").value.trim(),
    images: state.images.slice(),
    analysis: {
      problemSummary: $("f_problem").value.trim(),
      solvingSummary: $("f_solution").value.trim(),
      wrongPoint: $("f_wrong").value.trim(),
      errorType: $("f_errorType").value,
      patternTag: $("f_pattern").value.trim(),
      reviewPoint: $("f_review").value.trim()
    },
    reviewed: false
  };
  state.entries.unshift(entry);
  persist();
  resetForm();
  activateTab("home");
}
function bind(){
  $("cameraBtn").addEventListener("click", ()=> $("cameraInput").click());
  $("galleryBtn").addEventListener("click", ()=> $("galleryInput").click());
  $("cameraInput").addEventListener("change", e=>handleFiles(e.target.files));
  $("galleryInput").addEventListener("change", e=>handleFiles(e.target.files));
  $("analyzeBtn").addEventListener("click", analyzeImage);
  $("saveBtn").addEventListener("click", saveEntry);
  $("resetBtn").addEventListener("click", resetForm);
  $("buildPrintBtn").addEventListener("click", renderPrint);
  $("exportBtn").addEventListener("click", ()=>{
    const blob = new Blob([JSON.stringify(state.entries,null,2)], {type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "오답노트_백업.json";
    a.click();
  });
  $("importInput").addEventListener("change", async e=>{
    const file = e.target.files[0];
    if(!file) return;
    const txt = await file.text();
    state.entries = JSON.parse(txt);
    persist();
    alert("복원 완료");
  });
  $("seedBtn").addEventListener("click", ()=>{
    state.entries = SEED.slice();
    persist();
  });
  $("clearBtn").addEventListener("click", ()=>{
    if(confirm("전체 데이터를 삭제할까요?")){
      state.entries = [];
      persist();
    }
  });
}
function renderAll(){
  renderStats();
  renderRecent();
  renderTimeline();
  renderClusters();
  renderPrint();
}
load();
bind();
resetForm();
renderAll();
healthCheck();
