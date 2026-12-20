"use strict";
const $ = id => document.getElementById(id);
const LEVELS = [
  {name:"Разминка",desc:"× 2, 5, 10",factors:[2,5,10]},
  {name:"Новичок",desc:"× 3, 4",factors:[3,4]},
  {name:"Продвинутый",desc:"× 6, 7",factors:[6,7]},
  {name:"Эксперт",desc:"× 8, 9",factors:[8,9]},
  {name:"Вся таблица",desc:"× 1–10",factors:[1,2,3,4,5,6,7,8,9,10]},
  {name:"Подготовка к ОГЭ",desc:"×, ÷, пропуски",factors:[1,2,3,4,5,6,7,8,9,10]}
];
const TITLES = {record:"Побей свой рекорд",safe:"Взлом сейфа",bingo:"Математическое бинго",review:"Повторение ошибок"};
const fresh = () => ({games:0,correct:0,attempts:0,streak:0,bests:{},weak:{},level:0});
let stats = fresh();
try {const saved=JSON.parse(localStorage.getItem("auto-math-v1"));if(saved && typeof saved==="object")stats={...fresh(),...saved};}catch{}
let level = Number.isInteger(stats.level) && LEVELS[stats.level] ? stats.level : 0;
let state = null;
const save = () => {try{localStorage.setItem("auto-math-v1",JSON.stringify(stats));}catch{}};
const shuffle = list => {const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const key = (a,b) => [Math.min(a,b),Math.max(a,b)].join("x");
function facts(i=level){
  const found = new Map();
  for(const a of LEVELS[i].factors) for(let b=1;b<=10;b++)found.set(key(a,b),{a,b});
  return [...found.values()];
}
function problem(f, mixed=false, kind=null){
  let {a,b}=f;
  if(Math.random()<.5)[a,b]=[b,a];
  const type=kind || (mixed ? ["mul","div","missing"][Math.floor(Math.random()*3)] : "mul");
  let text,answer,hint;
  if(type==="div"){text=a*b+" ÷ "+a+" = ?";answer=b;hint="Какое число нужно умножить на "+a+", чтобы получить "+a*b+"?";}
  else if(type==="missing"){text=a+" × ? = "+a*b;answer=b;hint="Раздели "+a*b+" на "+a+".";}
  else {
    text=a+" × "+b+" = ?";answer=a*b;
    const c=Math.min(a,b),d=Math.max(a,b);
    hint=c===1?"При умножении на 1 число не меняется.":c===2?"Удвой "+d+".":c===5?"Половина от "+d+" × 10.":d===10?"Припиши ноль к "+c+".":d===9?"Умножь "+c+" на 10 и вычти "+c+".":d===8?"Умножь "+c+" на 4 и удвой результат.":c===3?"Сложи "+d+" три раза.":c===4?"Удвой "+d+" дважды.":"Вспомни "+(c-1)+" × "+d+" и прибавь "+d+".";
  }
  return {a,b,key:key(a,b),type,text,answer,hint};
}
function orderedFacts(i){
  const pool=shuffle(facts(i));
  // Give previously missed facts priority; shuffle ties.
  return pool.sort((a,b)=>(stats.weak[key(b.a,b.b)]||0)-(stats.weak[key(a.a,a.b)]||0));
}
function makeProblems(count,i=level){
  const pool=orderedFacts(i);
  return pool.slice(0,count).map((f,n)=>problem(f,i===5,i===5?["mul","div","missing"][n%3]:null));
}
function renderHome(){
  $("stat-games").textContent=stats.games;
  $("stat-correct").textContent=stats.correct;
  $("stat-accuracy").textContent=stats.attempts?Math.round(stats.correct/stats.attempts*100)+"%":"—";
  $("stat-streak").textContent=stats.streak;
  $("level-label").textContent="Уровень "+(level+1)+" из "+LEVELS.length;
  $("levels").innerHTML=LEVELS.map((l,i)=>'<button class="level '+(i===level?"selected":"")+'" aria-pressed="'+(i===level)+'" data-level="'+i+'"><strong>'+l.name+'</strong><small>'+l.desc+'</small></button>').join("");
  const weak=Object.entries(stats.weak).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  $("review-panel").hidden=!weak.length;
  $("review-text").textContent=weak.slice(0,8).map(([k])=>k.replace("x"," × ")).join(" · ")+(weak.length>8?" и другие":"");
}
function start(mode){
  const l=level;
  state={mode,level:l,started:Date.now(),correct:0,attempts:0,streak:0,maxStreak:0,score:0,recordStreak:0,originalDone:0,errors:new Map(),finished:false,index:0,done:0,locked:false,phase:"question"};
  if(mode==="record") {state.queue=makeProblems(10,l);state.total=10;}
  if(mode==="review"){
    let f=Object.entries(stats.weak).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k])=>{const [a,b]=k.split("x").map(Number);return {a,b};});
    if(!f.length){state=null;return;}
    state.queue=f.map(x=>problem(x));state.total=f.length;
  }
  if(mode==="safe"){state.queue=makeProblems(5,l);state.total=5;state.digits=[];}
  if(mode==="bingo"){
    const unique=new Map();
    for(const f of orderedFacts(l)){const p=problem(f,l===5);if(!unique.has(p.answer))unique.set(p.answer,p);}
    state.queue=[...unique.values()].slice(0,9);
    state.board=shuffle(state.queue.map(p=>p.answer));state.marked=[];state.win=[];
  }
  $("home").hidden=true;$("play").hidden=false;
  $("play-level").textContent=mode==="review"?"Сложные примеры":LEVELS[l].name+" · "+LEVELS[l].desc;
  render();window.scrollTo(0,0);
}
function register(p,ok){
  const s=state;s.attempts++;stats.attempts++;
  if(ok){s.correct++;stats.correct++;s.streak++;s.maxStreak=Math.max(s.maxStreak,s.streak);stats.streak=Math.max(stats.streak,s.streak);if(stats.weak[p.key]){stats.weak[p.key]--;if(!stats.weak[p.key])delete stats.weak[p.key];}}
  else{s.streak=0;stats.weak[p.key]=(stats.weak[p.key]||0)+2;s.errors.set(p.key,p.a+" × "+p.b+" = "+p.a*p.b);}
  save();
}
function feedback(message,good){
  const e=$("feedback");e.textContent=message;e.className="feedback "+(good?"good":"bad");
}
function shell(content,lead){
  return '<div class="play-card"><h1>'+TITLES[state.mode]+'</h1><p class="lead">'+lead+'</p>'+content+'</div>';
}
const metrics=(left,right,percent)=>'<div class="metrics"><span>'+left+'</span><span>'+right+'</span></div><div class="track" role="progressbar" aria-valuenow="'+Math.round(percent)+'" aria-valuemin="0" aria-valuemax="100"><div style="width:'+Math.min(100,percent)+'%"></div></div>';
const answerForm=(label="Проверить")=>'<form id="answer-form" class="answer-form"><input id="answer" aria-label="Ответ" placeholder="Ответ" type="text" inputmode="numeric" pattern="[0-9]+" autocomplete="off" maxlength="3" required><button class="primary" type="submit">'+label+'</button></form>';
const hintControls=()=>'<div class="hint-row"><button class="quiet" id="hint">💡 Подсказка</button><button class="quiet" id="dont-know">Не помню</button></div><p class="hint-text" id="hint-text" hidden></p><div id="feedback" class="feedback" role="status"></div><div class="result-actions" id="next-action" hidden><button class="primary" id="next">Дальше →</button></div>';
function wireHint(p,submit){
  $("hint").onclick=()=>{$("hint-text").hidden=false;$("hint-text").textContent=p.hint;};
  $("dont-know").onclick=()=>submit(null);
}
function render(){
  const s=state;
  if(s.finished){renderResult();return;}
  if(s.mode==="record"||s.mode==="review")renderRecord();
  else if(s.mode==="safe")renderSafe();
  else renderBingo();
}
function renderRecord(){
  const s=state,p=s.queue[s.index];if(!p){finish();return;}
  const extra=Boolean(p.retry);
  $("stage").innerHTML=shell(metrics(extra?"Повторение ошибок":"Пример "+(s.originalDone+1)+" / "+s.total,"Баллы: <b>"+s.score+"</b> · Серия: <b>"+s.streak+"</b>",100*s.originalDone/s.total)+'<div class="problem">'+p.text+'</div>'+answerForm()+hintControls()+'<p class="record-best">Рекорд уровня: '+(stats.bests["record-"+s.level]||0)+' баллов</p>',"Отвечай в удобном темпе. Ошибки вернутся через несколько заданий.");
  const submit=val=>{
    if(s.locked)return;s.locked=true;
    const ok=val===p.answer;register(p,ok);
    let bonus=false;
    if(!p.retry){s.originalDone++;if(ok){s.recordStreak++;bonus=s.recordStreak%3===0;s.score+=1+(bonus?1:0);}else s.recordStreak=0;}
    if(!ok){
      // Insert a new variant after two intervening questions, or at the end.
      const retry={...problem(p,s.level===5,p.type),retry:true};
      s.queue.splice(Math.min(s.index+3,s.queue.length),0,retry);
    }
    $("answer").disabled=true;$("answer-form").querySelector("button").disabled=true;$("hint").disabled=true;$("dont-know").disabled=true;
    feedback(ok?"Верно! "+(bonus?"Бонус за серию +1.":""):"Правильный ответ: "+p.answer+". Повторим ещё.",ok);
    // Progress and record are based on original questions only.
    $("next-action").hidden=false;$("next").focus();$("next").onclick=()=>{s.index++;s.locked=false;render();};
  };
  $("answer-form").onsubmit=e=>{e.preventDefault();submit(Number($("answer").value));};
  wireHint(p,submit);$("answer").focus({preventScroll:true});
}
function codeStrip(){
  return '<div class="code-strip" aria-label="Цифры кода">'+Array.from({length:5},(_,i)=>'<span class="'+(state.digits[i]===undefined?"empty":"")+'">'+(state.digits[i]===undefined?"•":state.digits[i])+'</span>').join("")+'</div>';
}
function renderSafe(){
  const s=state;
  if(s.index===5){
    $("stage").innerHTML=shell('<div class="finish-icon" aria-hidden="true">🔐</div>'+codeStrip()+'<div class="problem" style="font-size:30px">Введи секретный код</div><form class="answer-form" id="code-form"><input id="code" aria-label="Пятизначный код" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="off" required placeholder="00000"><button class="primary">Открыть</button></form><div class="feedback" id="feedback" role="status"></div>',"Все пять цифр найдены! Собери их слева направо.");
    $("code-form").onsubmit=e=>{e.preventDefault();if($("code").value===s.digits.join(""))finish();else feedback("Код не подошёл. Сверь порядок цифр.",false);};$("code").focus({preventScroll:true});return;
  }
  const p=s.queue[s.index];
  $("stage").innerHTML=shell(metrics("Замок "+(s.index+1)+" / 5","Код: <b>"+s.digits.length+" / 5</b>",s.index*20)+codeStrip()+'<div class="problem">'+p.text+'</div>'+answerForm()+hintControls(),"Реши пример целиком. Последняя цифра ответа станет частью кода.");
  const submit=val=>{
    if(s.locked)return;const ok=val===p.answer;register(p,ok);
    if(!ok){feedback("Правильный ответ: "+p.answer+". Введи его, чтобы получить цифру.",false);$("answer").value="";$("answer").focus();return;}
    s.locked=true;s.digits.push(p.answer%10);$("answer").disabled=true;$("answer-form").querySelector("button").disabled=true;$("hint").disabled=true;$("dont-know").disabled=true;
    feedback("Верно! Цифра кода: "+p.answer%10,true);$("next-action").hidden=false;$("next").focus();$("next").onclick=()=>{s.index++;s.locked=false;render();};
  };
  $("answer-form").onsubmit=e=>{e.preventDefault();submit(Number($("answer").value));};
  wireHint(p,submit);$("answer").focus({preventScroll:true});
}
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function renderBingo(){
  const s=state,p=s.queue[s.index];if(!p){finish();return;}
  $("stage").innerHTML=shell(metrics("Отмечено: "+s.marked.length+" / 9","Серия: <b>"+s.streak+"</b>",s.marked.length/9*100)+'<div class="problem">'+p.text+'</div><div class="bingo-board">'+s.board.map((n,i)=>'<button class="bingo-cell '+(s.marked.includes(i)?"marked":"")+'" data-cell="'+i+'" '+(s.marked.includes(i)?"disabled":"")+'>'+n+'</button>').join("")+'</div>'+hintControls(),"Выбери ответ на поле. Собери три клетки в ряд, столбец или по диагонали.");
  const submit=idx=>{
    if(s.locked)return;
    const ok=idx!==null&&s.board[idx]===p.answer;register(p,ok);
    if(!ok){feedback("Правильный ответ: "+p.answer+". Найди его на поле.",false);if(idx!==null){const b=document.querySelector('[data-cell="'+idx+'"]');b.classList.add("miss");setTimeout(()=>b.classList.remove("miss"),450);}return;}
    s.locked=true;s.marked.push(idx);const b=document.querySelector('[data-cell="'+idx+'"]');b.classList.add("marked");b.disabled=true;
    document.querySelectorAll(".bingo-cell").forEach(x=>x.disabled=true);$("hint").disabled=true;$("dont-know").disabled=true;
    const line=lines.find(line=>line.every(i=>s.marked.includes(i)));
    if(line){s.win=line;line.forEach(i=>document.querySelector('[data-cell="'+i+'"]').classList.add("win"));feedback("Бинго! Линия собрана.",true);$("next").textContent="Результат →";}
    else feedback("Верно! Клетка отмечена.",true);
    $("next-action").hidden=false;$("next").focus();$("next").onclick=()=>{if(line)finish();else{s.index++;s.locked=false;render();}};
  };
  document.querySelectorAll("[data-cell]").forEach(b=>b.onclick=()=>submit(Number(b.dataset.cell)));
  wireHint(p,submit);
}
function finish(){
  const s=state;if(s.finished)return;s.finished=true;
  stats.games++;
  // Retries improve recall but do not inflate the record.
  s.recordScore=s.score;
  if(s.mode==="record"){
    const k="record-"+s.level;const old=stats.bests[k]||0;
    s.newBest=s.recordScore>old;stats.bests[k]=Math.max(old,s.recordScore);
  }
  save();renderResult();
}
function renderResult(){
  const s=state;const secs=Math.floor((Date.now()-s.started)/1000);
  const title=s.mode==="safe"?"Сейф открыт!":s.mode==="bingo"?"Бинго!":s.mode==="review"?"Повторение завершено!":s.newBest?"Новый личный рекорд!":"Раунд завершён!";
  const accuracy=s.attempts?Math.round(100*s.correct/s.attempts):0;
  const results=s.mode==="record"?'<div><span>Баллы рекорда</span><strong>'+s.recordScore+'</strong></div>':'<div><span>Верно</span><strong>'+s.correct+'</strong></div>';
  $("stage").innerHTML='<div class="play-card result"><div class="trophy" aria-hidden="true">'+(s.mode==="safe"?"🔓":s.mode==="bingo"?"🎯":"🏆")+'</div><h1>'+title+'</h1><p class="lead">'+(s.errors.size?"Ошибки — это примеры, которые мы потренируем ещё.":"Отличная работа! Все ответы верны.")+'</p><div class="result-grid">'+results+'<div><span>Точность</span><strong>'+accuracy+'%</strong></div><div><span>Время</span><strong>'+Math.floor(secs/60)+':'+String(secs%60).padStart(2,"0")+'</strong></div></div>'+(s.errors.size?'<div class="mistakes"><strong>Стоит повторить:</strong><p>'+[...s.errors.values()].join(" · ")+'</p></div>':'')+'<div class="result-actions"><button class="primary" id="again">Играть ещё</button><button class="secondary" id="home-btn">Все игры</button></div></div>';
  $("again").onclick=()=>{const mode=s.mode;if(mode==="review"&&!Object.keys(stats.weak).length)home();else start(mode);};
  $("home-btn").onclick=home;
}
function home(){state=null;$("play").hidden=true;$("home").hidden=false;renderHome();window.scrollTo(0,0);}
$("levels").addEventListener("click",e=>{const b=e.target.closest("[data-level]");if(b){level=Number(b.dataset.level);stats.level=level;save();renderHome();}});
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>start(b.dataset.mode)));
$("review-start").onclick=()=>start("review");
$("back").onclick=()=>{if(!state||state.finished||confirm("Выйти из игры? Ответы сохранятся, незавершённый раунд не засчитается."))home();};
$("reset-progress").onclick=()=>{if(confirm("Удалить все сохранённые результаты и рекорды на этом устройстве?")){stats=fresh();level=0;save();home();}};
renderHome();
