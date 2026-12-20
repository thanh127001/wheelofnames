(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const COLORS = ["#8edbb6","#68b9df","#b78bd4","#f5d66c","#f3a47d","#82c9d9","#a8a0ed","#f0a9c7","#a7d58b","#f1ba83"];
  const STORAGE_KEY = "wheelOfNames.v1";
  const canvas = $("wheelCanvas"), ctx = canvas.getContext("2d");
  let entries=[],results=[],selected=new Set(),angle=0,spinning=false;
  let soundOn=true,sortAscending=true,unlimitedSpins=false,audioContext=null,toast;
  let nextEntryId=1;

  function normalizeEntry(value,index){
    if(typeof value==="string")return {id:nextEntryId++,name:value.trim(),wins:0};
    return {id:Number.isInteger(value.id)?value.id:nextEntryId++,name:String(value.name||"").trim(),note:String(value.note||""),wins:Math.max(0,Number(value.wins)||0)};
  }
  function getEligibleEntries(){return unlimitedSpins?entries:entries.filter(entry=>entry.wins===0);}
  function save(){
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify({entries,results,unlimitedSpins,soundOn,sortAscending,nextEntryId}));}
    catch{showToast("Could not save data in this browser.");}
  }
  function load(){
    try{
      const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");
      if(data&&Array.isArray(data.entries)){
        nextEntryId=Number(data.nextEntryId)||1;
        entries=data.entries.map(normalizeEntry).filter(entry=>entry.name);
        if(entries.length===0){
          entries=["Eric","Hanna","Ali","Gabriel","Charles","Fatima","Diya","Beatriz"].map(name=>({id:nextEntryId++,name,wins:0}));
          results=[];
        }else{
          results=Array.isArray(data.results)?data.results:[];
        }
        unlimitedSpins=data.unlimitedSpins===true;
        // Migrate the previous Remove winner setting: checked meant repeat winners stay eligible.
        if(data.unlimitedSpins===undefined)unlimitedSpins=data.removeWinner===true;
        soundOn=data.soundOn!==false;sortAscending=data.sortAscending!==false;
      }else entries=["Eric","Hanna","Ali","Gabriel","Charles","Fatima","Diya","Beatriz"].map(normalizeEntry);
    }catch{entries=["Eric","Hanna","Ali","Gabriel","Charles","Fatima","Diya","Beatriz"].map(normalizeEntry);}
    $("unlimitedSpinsToggle").checked=unlimitedSpins;
  }
  function showToast(message){$("toastMessage").textContent=message;if(window.bootstrap){toast||=new bootstrap.Toast($("appToast"),{delay:2200});toast.show();}}
  function updateCounts(){
    const eligible=getEligibleEntries(),total=entries.length,available=eligible.length;
    $("entriesCount").textContent=total;
    $("stageCount").textContent=available+" available";

    $("spinBtn").disabled=spinning||available<2;
    $("spinBtn").title=available<2?"At least two eligible entries are required":"Spin the wheel";
    $("soundBtn").innerHTML=soundOn?'<i class="bi bi-volume-up me-1"></i>Sound on':'<i class="bi bi-volume-mute me-1"></i>Sound off';
    $("sortLabel").textContent=sortAscending?"A–Z":"Z–A";
    $("sortBtn").querySelector("i").className=sortAscending?"bi bi-sort-alpha-down":"bi bi-sort-alpha-up";
    $("selectionCount").textContent=selected.size+" selected";
    $("deleteSelectedBtn").disabled=selected.size===0;
    const singleSelected=selected.size===1;
    $("editNameBtn").disabled=!singleSelected;
    $("writeNoteBtn").disabled=!singleSelected;
    $("selectAllBtn").textContent=selected.size===entries.length&&entries.length?"Clear selection":"Select all";
    renderEntries();
  }
  function renderEntries(){
    const list=$("entriesList");list.replaceChildren();
    $("emptyEntries").hidden=entries.length>0;list.hidden=entries.length===0;
    entries.forEach((entry,index)=>{
      const li=document.createElement("li");
      const row=document.createElement("div");
      const unavailable=!unlimitedSpins&&entry.wins>0;
      row.className="entry-row"+(selected.has(index)?" selected":"")+(unavailable?" entry-row-won":"");
      const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.checked=selected.has(index);checkbox.setAttribute("aria-label","Select "+entry.name);
      checkbox.addEventListener("change",()=>toggleSelected(index));
      const number=document.createElement("span");number.className="entry-index";number.textContent=String(index+1);
      const note=document.createElement("span");note.className="entry-note-text";note.textContent=entry.note||"—";note.title=entry.note||"No note";
      const text=document.createElement("span");text.className="entry-row-label";text.textContent=entry.name;
      const wins=document.createElement("span");wins.className="entry-win-count";
      if(entry.wins===1){const star=document.createElement("i");star.className="bi bi-star-fill";star.setAttribute("aria-label","1 win");wins.append(star);}
      else if(entry.wins>1){const count=document.createElement("span");count.className="win-number";count.textContent=entry.wins;const star=document.createElement("i");star.className="bi bi-star-fill";star.setAttribute("aria-label","wins");wins.append(count,star);}
      if(unavailable){wins.title="Already selected as a winner; excluded from the wheel";wins.setAttribute("aria-label",entry.wins+" wins; no longer eligible");}
      row.append(checkbox,number,note,text,wins);li.append(row);list.append(li);
    });
  }
  function toggleSelected(index){selected.has(index)?selected.delete(index):selected.add(index);updateCounts();}
  function fitText(text,maxWidth,startSize){
    let size=startSize;ctx.font="600 "+size+"px system-ui,sans-serif";
    while(ctx.measureText(text).width>maxWidth&&size>10){size--;ctx.font="600 "+size+"px system-ui,sans-serif";}
    return size;
  }
  function drawWheel(){
    const wheelEntries=getEligibleEntries();
    const size=canvas.width,center=size/2,radius=size/2-22;ctx.clearRect(0,0,size,size);
    ctx.save();ctx.translate(center,center);ctx.rotate(angle);
    if(!wheelEntries.length){
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fillStyle="#eeedf5";ctx.fill();
      ctx.fillStyle="#9995aa";ctx.font="600 28px system-ui";ctx.textAlign="center";
      ctx.fillText(entries.length?"Everyone has won!":"Add entries to begin",0,10);
    }else{
      const arc=Math.PI*2/wheelEntries.length;
      wheelEntries.forEach((entry,index)=>{
        const start=-Math.PI/2+index*arc,end=start+arc;
        ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,radius,start,end);ctx.closePath();
        ctx.fillStyle=COLORS[index%COLORS.length];ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=5;ctx.stroke();
        ctx.save();ctx.rotate(start+arc/2);ctx.textAlign="right";ctx.textBaseline="middle";
        const maxWidth=Math.max(60,radius*.72),fontSize=fitText(entry.name,maxWidth,Math.min(36,Math.max(14,34-wheelEntries.length*.45)));
        ctx.font="600 "+fontSize+"px system-ui,sans-serif";ctx.fillStyle="#242238";ctx.shadowColor="#ffffff55";ctx.shadowBlur=2;
        ctx.fillText(entry.name,radius-35,0,maxWidth);ctx.restore();
      });
    }
    ctx.restore();ctx.beginPath();ctx.arc(center,center,radius,0,Math.PI*2);ctx.strokeStyle="#fff";ctx.lineWidth=10;ctx.stroke();
    ctx.beginPath();ctx.arc(center,center,70,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#e9e7f3";ctx.lineWidth=4;ctx.stroke();
  }
  function random(){const value=new Uint32Array(1);if(window.crypto?.getRandomValues){crypto.getRandomValues(value);return value[0]/4294967296;}return Math.random();}
  function playTick(final=false){
    if(!soundOn)return;
    try{audioContext||=new(window.AudioContext||window.webkitAudioContext)();if(audioContext.state==="suspended")audioContext.resume();const now=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type="sine";osc.frequency.setValueAtTime(final?880:520,now);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(final?.055:.025,now+.004);gain.gain.exponentialRampToValueAtTime(.0001,now+.045);osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+.05);}catch{}
  }
  function spin(){
    const wheelEntries=getEligibleEntries();
    if(spinning||wheelEntries.length<2){if(wheelEntries.length<2)showToast("At least two eligible entries are required to spin.");return;}
    spinning=true;updateCounts();
    const targetIndex=Math.floor(random()*wheelEntries.length),target=wheelEntries[targetIndex],arc=Math.PI*2/wheelEntries.length;
    const current=((angle%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
    const desired=(Math.PI*2+Math.PI/2-(targetIndex+.5)*arc)%(Math.PI*2);
    const delta=(desired-current+Math.PI*2)%(Math.PI*2),total=Math.PI*2*(5+Math.floor(random()*3))+delta;
    const start=angle,duration=5200+random()*900,startTime=performance.now();let lastSegment=-1;
    function frame(now){
      const progress=Math.min(1,(now-startTime)/duration);angle=start+total*(1-Math.pow(1-progress,4.2));
      const pointer=(Math.PI*2-(((angle%(Math.PI*2))+Math.PI*2)%(Math.PI*2))+Math.PI/2+Math.PI*2)%(Math.PI*2);
      const currentSegment=Math.floor(pointer/arc)%wheelEntries.length;
      if(currentSegment!==lastSegment){playTick();lastSegment=currentSegment;}
      drawWheel();
      if(progress<1)requestAnimationFrame(frame);
      else{
        angle=start+total;drawWheel();spinning=false;
        target.wins+=1;
        results.unshift({name:target.name,time:new Date().toISOString()});
        save();updateCounts();drawWheel();playTick(true);showWinner(target.name);
      }
    }
    requestAnimationFrame(frame);
  }
  function showWinner(name){$("winnerTitle").textContent=name+"!";$("winnerOverlay").hidden=false;launchConfetti();}
  function hideWinner(){$("winnerOverlay").hidden=true;}
  function launchConfetti(){
    const colors=["#7568d5","#f5cf62","#68cba4","#ec91b3","#65b7dc"];
    for(let i=0;i<55;i++){const piece=document.createElement("i");piece.style.cssText="position:fixed;z-index:12;left:"+random()*100+"%;top:-12px;width:7px;height:12px;background:"+colors[i%colors.length]+";border-radius:2px;pointer-events:none;transform:rotate("+random()*360+"deg);animation:confetti-fall "+(2+random()*2)+"s linear forwards";document.body.append(piece);setTimeout(()=>piece.remove(),4300);}
  }
  function addEntry(){
    const value=prompt("Enter a name or item:");
    if(value?.trim()){entries.push({id:nextEntryId++,name:value.trim(),wins:0});selected.clear();save();updateCounts();drawWheel();}
  }
  function deleteSelected(){
    if(!selected.size)return;
    const count=selected.size;if(!confirm("Remove "+count+" selected "+(count===1?"entry":"entries")+"?"))return;
    entries=entries.filter((_,index)=>!selected.has(index));selected.clear();save();updateCounts();drawWheel();
  }
  const addNamesModalElement = $("addNamesModal");
  const addNamesModal = addNamesModalElement && window.bootstrap ? new bootstrap.Modal(addNamesModalElement) : null;
  function openAddNames(){
    $("addNamesTextarea").value="";
    updateAddNamesCount();
    if(addNamesModal)addNamesModal.show();
    else { addNamesModalElement.classList.add("show"); addNamesModalElement.style.display="block"; addNamesModalElement.removeAttribute("aria-hidden"); document.body.classList.add("modal-open"); }
    setTimeout(()=>$("addNamesTextarea").focus(),150);
  }
  function updateAddNamesCount(){
    const count=$("addNamesTextarea").value.split(/\r?\n/).map(name=>name.trim()).filter(Boolean).length;
    $("addNamesCount").textContent=count+" "+(count===1?"name":"names");
  }
  function addNames(){
    const names=$("addNamesTextarea").value.split(/\r?\n/).map(name=>name.trim()).filter(Boolean);
    if(!names.length){showToast("Enter at least one name.");return;}
    names.forEach(name=>entries.push({id:nextEntryId++,name,wins:0}));
    selected.clear();save();updateCounts();drawWheel();
    if(addNamesModal)addNamesModal.hide();
    else { addNamesModalElement.classList.remove("show"); addNamesModalElement.style.display=""; addNamesModalElement.setAttribute("aria-hidden","true"); document.body.classList.remove("modal-open"); }
    showToast(names.length+" "+(names.length===1?"name":"names")+" added.");
  }
  $("addNamesBtn").addEventListener("click",openAddNames);
  $("addNamesTextarea").addEventListener("input",updateAddNamesCount);
  $("confirmAddNamesBtn").addEventListener("click",addNames);

  $("spinBtn").addEventListener("click",spin);canvas.addEventListener("click",spin);

  $("shuffleBtn").addEventListener("click",()=>{for(let i=entries.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[entries[i],entries[j]]=[entries[j],entries[i]];}selected.clear();save();updateCounts();drawWheel();});
  $("sortBtn").addEventListener("click",()=>{entries.sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:"base"})*(sortAscending?1:-1));sortAscending=!sortAscending;selected.clear();save();updateCounts();drawWheel();});
  $("selectAllBtn").addEventListener("click",()=>{if(selected.size===entries.length)selected.clear();else selected=new Set(entries.map((_,index)=>index));updateCounts();});
  $("editNameBtn").addEventListener("click",()=>{
    if(selected.size!==1)return;
    const index=[...selected][0],entry=entries[index];
    const value=prompt("Edit name:",entry.name);
    if(value===null)return;
    const name=value.trim();
    if(!name){showToast("Name cannot be empty.");return;}
    entry.name=name;save();updateCounts();drawWheel();
  });
  $("writeNoteBtn").addEventListener("click",()=>{
    if(selected.size!==1)return;
    const index=[...selected][0],entry=entries[index];
    const value=prompt("Write a note for "+entry.name+":",entry.note||"");
    if(value===null)return;
    entry.note=value.trim();save();updateCounts();
  });
  $("deleteSelectedBtn").addEventListener("click",deleteSelected);
  $("resetBtn").addEventListener("click",()=>{if(!confirm("Reset the wheel and restore the default entries?"))return;entries=["Eric","Hanna","Ali","Gabriel","Charles","Fatima","Diya","Beatriz"].map(name=>({id:nextEntryId++,name,wins:0}));results=[];selected.clear();save();updateCounts();drawWheel();});

  $("unlimitedSpinsToggle").addEventListener("change",event=>{unlimitedSpins=event.target.checked;save();updateCounts();drawWheel();});
  $("soundBtn").addEventListener("click",()=>{soundOn=!soundOn;save();updateCounts();});
  $("closeWinnerBtn").addEventListener("click",hideWinner);$("winnerDoneBtn").addEventListener("click",hideWinner);
  $("newWheelBtn").addEventListener("click",()=>{if(!confirm("Start a new wheel? Current entries and results will be cleared."))return;entries=[];results=[];selected.clear();save();updateCounts();drawWheel();});
  $("fullscreenBtn").addEventListener("click",async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch{showToast("Fullscreen is not available.");}});
  $("collapsePanelBtn").addEventListener("click",()=>{$("gameLayout").classList.add("panel-collapsed");});
  $("expandPanelBtn").addEventListener("click",()=>{$("gameLayout").classList.remove("panel-collapsed");});
  document.addEventListener("keydown",event=>{if(event.code==="Space"&& !["TEXTAREA","INPUT","BUTTON"].includes(document.activeElement.tagName)&&$("winnerOverlay").hidden){event.preventDefault();spin();}if(event.key==="Escape")hideWinner();});
  const animationStyle=document.createElement("style");animationStyle.textContent="@keyframes confetti-fall{to{transform:translateY(110vh) rotate(900deg);opacity:0}}";document.head.append(animationStyle);
  load();updateCounts();drawWheel();
})();