'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const version = '0.1.0';
  const state = {version, text: null, baseline: null, current: null};
  let zh = /^zh/i.test(navigator.language);
  const T = (en, tw) => zh ? tw : en;
  const words = [...document.querySelectorAll('[data-zh]')].map(el => [el,el.textContent]);
  function explain(w) {
    if (!zh) return w;
    const rules=[
      [/^Possible CI\/P/,'區間與 P 值可能不一致。請確認兩者採同一雙側檢定與模型。'],
      [/^Impossible reported/,'P 值或其界限不合理，請核對原文。'],
      [/^Nonpositive/,'比值或其界限不大於零。請核對取整、尺度及輸入。'],
      [/^Reversed|^Reported interval limits/,'信賴區間上下限順序顛倒，請查證。'],
      [/^Estimate outside.*rounding/,'點估計在區間之外，可能是不同取整精度所致。'],
      [/^Estimate outside|^Reported estimate falls/,'點估計在區間之外。請查證原始結果及區間估計方法。'],
      [/^Reported estimate differs/,'點估計的差異超出四捨五入範圍。請核對輸入及模型。'],
      [/^Reported lower differs/,'區間下限差異超出四捨五入範圍。請核對輸入及模型。'],
      [/^Reported upper differs/,'區間上限差異超出四捨五入範圍。請核對輸入及模型。'],
      [/^Interval position/,'區間是否包含虛無值的判讀不同。請核對取整前的界限。'],
      [/^Point estimates favor/,'方向相反。請查證組別順序與事件定義。'],
      [/^At least two/,'至少需要兩項可供分析的獨立研究。'],
      [/^P underflowed/,'P 值小於可表示的數值，請勿寫為零。']
    ];
    const hit=rules.find(([re])=>re.test(w));
    return hit ? (w.startsWith('At least two') ? hit[1]+' '+w : hit[1]) : w;
  }
  function el(tag,parent,txt,cls) {
    const n=document.createElement(tag);
    if (txt!==undefined) n.textContent=txt;
    if (cls) n.className=cls;
    parent.append(n);
    return n;
  }
  function msg(target,txt,cls='alert') { el('div',target,txt,cls); }
  const fmt = v => v===0?'0':Math.abs(v)<0.0001||Math.abs(v)>1e5?v.toExponential(4):Number(v.toPrecision(6)).toString();
  const ci = r => fmt(r.estimate)+'  ['+fmt(r.lower)+', '+fmt(r.upper)+']';
  const schema = () => $('measure').value==='MD'?'study,estimate,se':'study,events1,total1,events0,total0';
  function setup() {
    $('schema').textContent=schema();
    $('correction').disabled=$('measure').value==='MD';
    if ($('correction').disabled) $('correction').value='none';
  }
  function translate() {
    document.documentElement.lang=T('en','zh-Hant');
    for(const [node,en] of words) node.textContent=T(en,node.dataset.zh);
    $('language').textContent=T('繁體中文','English');
    render();
  }
  function parseRows(source) {
    const lines=source.trim().split(/\r\n?|\n/).filter(l=>l.trim());
    const sep=(lines[0]||'').includes('\t')?'\t':',';
    const split=l=>l.split(sep).map(v=>v.trim().replace(/\u2212/g,'-'));
    const header=split(lines.shift()||'');
    if (header.join(',')!==schema()||header.length!==schema().split(',').length)
      throw Error(T('Expected this header — ','請使用這組欄名　')+schema());
    if(lines.length>1000) throw Error(T('Limit 1000 studies.','研究數上限為 1,000。'));
    return lines.map((line,i)=>{
      const a=split(line);
      if(a.length!==header.length||line.includes('"')||a[0].length>90)
        throw Error(T('Check column count and avoid quotes or long study names in row ','請核對欄位數並移除引號或過長的研究名稱，資料列 ')+(i+1));
      return Object.fromEntries(header.map((h,j)=>[h,a[j]]));
    });
  }
  function graph(parent,run) {
    const data=run.result, ratio=run.options.measure!=='MD';
    const rows=[...data.studies,{...data,study:T('Pooled','合併')}];
    const tr=ratio?Math.log:x=>x, inv=ratio?Math.exp:x=>x;
    const lo=Math.min(0,...rows.map(r=>tr(r.lower))),hi=Math.max(0,...rows.map(r=>tr(r.upper)));
    const x=z=>165+(z-lo)/(hi-lo)*388;
    if(!Number.isFinite(hi-lo)||hi<=lo||data.k>80) {
      msg(parent,T('See the table for all estimates. Plot limited to 80 studies and finite ranges.','請見完整表格。森林圖上限 80 項研究，且限有限數值範圍。'));return;
    }
    const height=rows.length*31+68;
    const wrap=el('div',parent,undefined,'scroll');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 820 '+height);
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label',T('Forest plot. See the numerical table below.','森林圖。詳細數值請見下表。'));
    wrap.append(svg);
    function draw(tag,props,str) {
      const nd=document.createElementNS(svg.namespaceURI,tag);
      for(const k of Object.keys(props))nd.setAttribute(k,props[k]);
      if(str!==undefined)nd.textContent=str;
      svg.append(nd);
    }
    const text=(x,y,str,more={})=>draw('text',{x,y,'font-size':14,fill:'#193a50',...more},str);
    text(5,16,T('Study','研究'));text(578,16,run.options.measure+'   [95% CI]');
    text(359,16,ratio?T('Log scale','對數尺度'):T('Linear scale','線性尺度'),{'text-anchor':'middle'});
    draw('line',{x1:x(0),x2:x(0),y1:21,y2:height-27,stroke:'#567884','stroke-dasharray':'4 4'});
    for(let i=0;i<=4;i++) {
      const z=lo+(hi-lo)*(i/4);
      text(x(z),height-6,Number(inv(z).toPrecision(3)),{'text-anchor':'middle'});
    }
    rows.forEach((r,i)=>{
      const y=40+31*i, a=x(tr(r.lower)),b=x(tr(r.upper)), c=x(tr(r.estimate));
      const w=Number.isFinite(r.weight)?Math.max(2,Math.sqrt(r.weight)):0;
      text(5,y+5,r.study.length>14?r.study.slice(0,13)+'…':r.study);
      text(578,y+5,[r.estimate,r.lower,r.upper].map(v=>Number(v.toPrecision(4))).join('   '));
      if(w){
        draw('line',{x1:a,y1:y,x2:b,y2:y,stroke:'#1b4763','stroke-width':1.6});
        draw('rect',{x:c-w,y:y-w,width:2*w,height:2*w,fill:'#1b4763'});
      }else draw('polygon',{points:[[a,y],[c,y-9],[b,y],[c,y+9]].join(' '),fill:'#007263'});
    });
  }
  function render() {
    const box=$('readout'),b=$('base'),r=$('results');
    box.replaceChildren();b.replaceChildren();r.replaceChildren();
    const {text,baseline,current}=state;
    $('pin').disabled=!current;
    $('save').disabled=!(current||baseline||text);
    if(text) {
      const flags=text.matches.filter(m=>m.issues.length);
      msg(box,T('Matched '+text.matches.length+' intervals. Review '+flags.length+'. Other text remains unchecked.',
        '辨識 '+text.matches.length+' 組區間，請複查 '+flags.length+' 組。其他文字仍須自行核對。'),text.matches.length?'summary':'alert');
      for (const m of text.matches.slice(0,400)) {
        const div=el('div',box,undefined,m.issues.length?'alert':'ok');
        el('b',div,T('Line ','第 ')+m.line+T(' · ',' 行　')+m.excerpt);
        m.issues.forEach(w=>el('div',div,explain(w)));
        if(!m.issues.length)el('div',div,T('No rule triggered. Check the original analysis.','未觸發規則，仍須核對原分析。'));
      }
      if(text.matches.length>400) msg(box,T('Only 400 shown. JSON includes all matches.','僅顯示前 400 組，JSON 含全部結果。'));
    }
    if(baseline) {
      msg(b,T('Baseline · ','基準　')+baseline.options.measure+' / '+baseline.options.model+'   '+ci(baseline.result),'summary');
      el('button',b,T('Remove baseline','移除基準')).onclick=()=>{state.baseline=null;render();};
    }
    if(!current)return;
    const {result,options,checks,printed}=current;
    msg(r,options.measure+'  '+ci(result)+'   ·   P '+(result.p===0?'< 1e-300':'= '+fmt(result.p)),'summary');
    el('p',r,'k = '+result.k+'　Q = '+fmt(result.q)+'　I² = '+fmt(result.i2)+'%　τ² = '+fmt(result.tau2));
    if(printed&&!checks.length)msg(r,T('The three reported values agree at the supplied precision. Verify the model separately.','三個數值在所列精度內相符，仍須另行確認方法。'),'ok');
    [...result.warnings,...checks].forEach(w=>msg(r,explain(w)));
    if(baseline) {
      const a=baseline.result;
      if(JSON.stringify(options)!==JSON.stringify(baseline.options))
        msg(r,T('Analysis settings changed. Treat this as a separate comparison.','設定已變動，請視為另一項分析。'));
      else {
        const nil=options.measure==='MD'?0:1, spans=v=>v.lower<=nil&&v.upper>=nil;
        msg(r,T('Difference in point estimates ','點估計差值　')+fmt(result.estimate-a.estimate)+
          T('. Studies included ', '。納入研究數 ')+a.k+' → '+result.k+
          (spans(result)===spans(a)?T('. Null inclusion unchanged.','。區間含虛無值的判讀相同。'):T('. Null inclusion changed. Review the cause.','。區間含虛無值的判讀改變，請核對原因。')),'summary');
      }
    }
    graph(r,current);
    const table=el('table',el('div',r,undefined,'scroll')),tr=el('tr',table);
    for(const title of [T('Study','研究'),options.measure,T('Lower','下限'),T('Upper','上限'),T('Weight %','權重 %')])el('th',tr,title);
    for(const s of [...result.studies,{...result,study:T('Pooled','合併'),weight:100}]) {
      const row=el('tr',table);
      [s.study,fmt(s.estimate),fmt(s.lower),fmt(s.upper),fmt(s.weight)].forEach(v=>el('td',row,v));
    }
    el('p',r,T('Dashed line marks the null. Verify clinical importance separately.','虛線標示虛無值。臨床重要性須另行判斷。'),'hint');
  }
  const invalidate=id=>{state[id]=null;render();};
  const okToReplace=()=>confirm(T('Replace the input with a synthetic example?','用虛構範例取代目前輸入的內容？'));
  const fields=['estimate','lower','upper'];
  $('language').onclick=()=>{zh=!zh;translate();};
  $('excerpt').oninput=()=>invalidate('text');
  for(const id of ['csv','measure','model','correction',...fields])$(id).oninput=()=>{setup();invalidate('current');};
  $('textExample').onclick=()=>{
    if($('excerpt').value&&!okToReplace())return;
    $('excerpt').value='RR 0.82 (95% CI 0.70 to 0.96; P = .03)\nMD = −0.3, 95% CI −0.8 to 0.2, P < .001\nOR 1.31 (95% CI 1.80 to 1.02)';
    invalidate('text');
  };
  $('dataExample').onclick=()=>{
    if(($('csv').value||fields.some(k=>$(k).value))&&!okToReplace())return;
    $('csv').value=schema()+'\n'+($('measure').value==='MD'?'A,-0.4,0.15\nB,0.2,0.2\nC,-0.6,0.32':'A,12,120,19,118\nB,27,160,18,164\nC,8,90,21,91');
    fields.forEach(id=>$(id).value='');
    invalidate('current');
  };
  for (const [control,id] of [['txtFile','excerpt'],['csvFile','csv']])$(control).onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    try {
      if(file.size>3e6)throw Error(T('File too large.','檔案太大。'));
      const s=await file.text();
      if(s.length>$(id).maxLength||/[\u0000\uFFFD]/.test(s))throw Error(T('Use a smaller UTF-8 text file.','請用較小的 UTF-8 純文字檔。'));
      if($(id).value&&!confirm(T('Replace existing text?','取代現有文字？')))return;
      $(id).value=s;$(id).oninput();
    }catch(err){alert(err.message);}
  };
  $('check').onclick=()=>{
    const matches=MetaCheck.scan($('excerpt').value);
    state.text={matches};render();
  };
  $('calculate').onclick=()=>{
    state.current=null;
    try{
      const options=Object.fromEntries(['measure','model','correction'].map(id=>[id,$(id).value]));
      const rows=parseRows($('csv').value);
      const result=MetaPool.analyze(rows,options);
      const printed=fields.some(id=>$(id).value.trim())?Object.fromEntries(fields.map(id=>[id,$(id).value.trim().replace(/\u2212/g,'-')])):null;
      const checks=printed?MetaPool.compare(result,printed,options.measure):[];
      state.current={options,rows,printed,result,checks};
      render();
    }catch(err){state.current=null;render();msg($('results'),explain(err.message));}
  };
  $('pin').onclick=()=>{if(state.current){state.baseline=state.current;render();}};
  $('save').onclick=()=>{
    const json=JSON.stringify({...state,notes:$('reason').value,savedUTC:new Date().toISOString()},null,2);
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const link=el('a',document.body);link.href=url;link.download='meta-recheck-'+Date.now()+'.json';link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $('print').onclick=()=>window.print();
  $('reset').onclick=()=>{
    if(!confirm(T('Clear all inputs, notes and results?','確定清空所有輸入、筆記和結果？')))return;
    document.querySelectorAll('textarea,input').forEach(n=>n.value='');
    for(const k of ['text','baseline','current'])state[k]=null;
    render();
  };
  setup();translate();
})();
