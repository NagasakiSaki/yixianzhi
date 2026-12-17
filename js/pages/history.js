
  renderStatusbar();
  renderTabbar("history");

  const TINTS = [
    "linear-gradient(150deg,#f6e3d7,#eed7cf)", "linear-gradient(150deg,#e5ddf0,#d8d0ea)",
    "linear-gradient(150deg,#efe9dc,#e7dfd0)", "linear-gradient(150deg,#f2ded2,#ecd4c6)",
    "linear-gradient(150deg,#dcead9,#cfe3cd)", "linear-gradient(150deg,#eae4da,#e0d9cd)",
  ];
  let editing = false;
  const sel = new Set();
  const tintOf = i => TINTS[i % TINTS.length];

  function list() { return Store.get().history; }

  function renderGrid() {
    const l = list();
    $("#grid").innerHTML = l.length ? l.map((h, i) => `
      <div class="hcard" data-id="${h.id}" data-i="${i}">
        ${h.image
          ? `<img src="${MediaCache.src(h.image)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" alt="${h.kind==='collage'?'演示拼贴':h.kind==='tryon'?'AI试穿效果':'旧版记录'}">`
          : `<div class="bg" style="background:${tintOf(i)}"></div>
             <div class="fit"><img src="assets/ph/model.svg" alt="试衣照"></div>`}
        <span style="position:absolute;bottom:6px;left:6px;background:#fff;padding:3px 6px;border-radius:6px;font-size:11px">${h.kind==='collage'?'演示拼贴':h.kind==='tryon'?'AI 试穿':'旧版记录'}</span><span class="ck"></span>
      </div>`).join("")
      : `<div class="empty" style="grid-column:1/-1"><span class="empty-visual">${uiIcon("photo")}</span><h3>还没有试穿记录</h3><br><a href="home.html" class="btn btn-primary">去试穿</a></div>`;

    $$(".hcard").forEach(c => c.addEventListener("click", () => {
      const id = c.dataset.id;
      if (editing) {
        sel.has(id) ? sel.delete(id) : sel.add(id);
        c.classList.toggle("sel", sel.has(id));
        $("#btnDel").textContent = `删除所选（${sel.size}）`;
      } else {
        openViewer(+c.dataset.i);
      }
    }));
  }

  /* ---- 查看器 ---- */
  let vIndex = 0, activeRecord=null;
  function matchedOutfit(record) {
    const matches=Store.get().customOutfits.filter(o=>sameGarments(o.items,record.items));
    return matches.find(o=>o.id===record.outfitId) ||
      matches.find(o=>o.scene===(record.context?.scene||record.scene));
  }
  function showPiece(item){
    const dialog=document.createElement('dialog');
    dialog.className='product-dialog';
    dialog.innerHTML='<form method="dialog"><h2></h2>'+itemImg(item)+'<p></p><button class="btn btn-primary">关闭</button></form>';
    dialog.querySelector('h2').textContent=item.name;
    dialog.querySelector('p').textContent=[item.cat,item.scene,item.color,item.warmth,
      item.ownership==='wishlist'?'想买':isPresetItem(item.id)?'预设':'我的衣橱'].filter(Boolean).join(' · ');
    dialog.querySelector('img').style.cssText='width:100%;height:32vh;object-fit:contain';
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  }
  function renderDetails(record){
    activeRecord=record.id;
    const ids=Array.isArray(record.items)?record.items:[];
    const pieces=ids.map(itemById),available=pieces.filter(Boolean);
    const saved=matchedOutfit(record);
    const favorite=$('#vFavorite'),restore=$('#vRestore');
    $('#vTitle').textContent=record.kind==='tryon'?'AI 试穿':record.kind==='collage'?'演示拼贴':'旧版记录';
    $('#vCount').textContent=(vIndex+1)+' / '+list().length;
    $('#vScene').textContent=[record.context?.scene||record.scene,record.model,available.some(i=>i.ownership==='wishlist')?'含想买单品':''].filter(Boolean).join(' · ');
    const strip=$('#vItems');
    strip.replaceChildren();
    if(!ids.length)strip.textContent='这条记录没有保留单品信息';
    pieces.forEach(item=>{
      const button=document.createElement('button');
      if(item){
        button.innerHTML=itemImg(item)+'<span></span>';
        button.querySelector('span').textContent=(item.ownership==='wishlist'?'想买 · ':'')+item.name;
        button.onclick=()=>showPiece(item);
      }else{
        button.disabled=true;
        button.innerHTML='<div class="v-missing">—</div><span>已移除</span>';
      }
      strip.append(button);
    });
    strip.scrollLeft=0;
    favorite.disabled=!available.length||available.length!==ids.length;
    favorite.textContent=saved&&Store.get().favorites.includes(saved.id)?'取消收藏':'收藏搭配';
    favorite.onclick=async()=>{
      if(saved)toggleFavorite(saved.id);
      else await saveOutfitDialog(ids,null,true,savedOutfitContext(record));
      if(activeRecord===record.id)renderDetails(record);
    };
    restore.disabled=!available.length;
    restore.textContent=available.length<ids.length?'用剩余单品搭配':'重新搭配';
    restore.onclick=()=>{
      const params=new URLSearchParams({items:available.map(i=>i.id).join(','),context:JSON.stringify(savedOutfitContext(record))});
      const model=Store.get().models.find(m=>m.id===record.modelId);
      if(!model&&!confirm('原试衣照片已移除，使用当前照片重新搭配？'))return;
      if(model&&Store.set({curModel:model.id})===false)return;
      AppNav.go('tryon.html?'+params);
    };
  }
  function openRecord(id){
    const index=list().findIndex(r=>r.id===id);
    if(index<0){toast('这条试穿记录已移除或尚未同步');return;}
    openViewer(index);
  }

  function openViewer(i) {
    vIndex = i;
    renderViewer();
    $("#viewer").classList.add("show");
  }
  function closeViewer() { activeRecord=null; $("#viewer").classList.remove("show"); }
  /* 打开时整建一次缩略图条；之后切换只换主图+挪选中框，不全量重建（真机不卡） */
  function renderViewer() {
    const l = list();
    $("#vStrip").innerHTML = l.map((h, i) => `
      <div class="vthumb" data-v="${i}">
        ${h.image
          ? `<img src="${MediaCache.src(h.image)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
          : `<div class="bg" style="background:${tintOf(i)}"></div><img src="assets/ph/model.svg">`}
      </div>`).join("");
    $$("[data-v]").forEach(t => t.addEventListener("click", () => {
      vIndex = +t.dataset.v;
      updateViewer();
    }));
    updateViewer();
  }
  function updateViewer() {
    const cur = list()[vIndex];
    if(!cur)return closeViewer();
    renderDetails(cur);
    if (cur && cur.image) {
      $("#vPhoto").style.background = "#1a1a1c";
      $("#vPhoto").innerHTML = `<img src="${MediaCache.src(cur.image)}" alt="AI试穿效果" style="max-width:100%;max-height:100%;border-radius:20px;object-fit:contain">`;
      /* 旧记录可能保存了模型返回的横条图；查看时按竖幅居中裁切展示，新记录本身已按人物照比例保存 */
      const img = $("#vPhoto img");
      const fitLegacy = () => {
        if (cur.kind!=='collage' && img.naturalWidth > img.naturalHeight) {
          img.style.width = "100%"; img.style.height = "100%";
          img.style.objectFit = "cover"; img.style.background = "#fff";
        }
      };
      img.addEventListener("load", fitLegacy);
      if (img.complete) fitLegacy();
    } else {
      $("#vPhoto").style.background = tintOf(vIndex);
      $("#vPhoto").innerHTML = `<img src="assets/ph/model.svg">`;
    }
    $$("#vStrip .vthumb").forEach((t, i) => t.classList.toggle("on", i === vIndex));
    $$("#vStrip .vthumb")[vIndex]?.scrollIntoView({ inline: "center", behavior: "smooth" });
  }

  /* ---- 编辑/删除 ---- */
  $("#btnEdit").addEventListener("click", () => {
    editing = !editing;
    sel.clear();
    $("#btnEdit").textContent = editing ? "完成" : "编辑";
    $("#appRoot").classList.toggle("editing", editing);
    $("#appRoot").classList.toggle("editing-bar", editing);
    $("#btnDel").textContent = "删除所选（0）";
    renderGrid();
  });
  $("#btnDel").addEventListener("click", () => {
    if (!sel.size) { toast("先选择要删除的记录"); return; }
    // 删除时顺带置 historySeeded，兼容老数据没有该标记的情况，保证删空后不再自动播种
    Store.set({ history: list().filter(h => !sel.has(h.id)), historySeeded: true });
    savedToast(`已删除 ${sel.size} 条记录`);
    sel.clear();
    $("#btnDel").textContent = "删除所选（0）";
    renderGrid();
  });

  renderGrid();

  const targetRecord=new URLSearchParams(location.search).get('record');
  if(targetRecord){
    history.replaceState(history.state,'',location.pathname+'#photos');
    openRecord(targetRecord);
  }
  window.addEventListener('data-synced',()=>{
    renderGrid();
    if(!activeRecord)return;
    const index=list().findIndex(r=>r.id===activeRecord);
    if(index<0)closeViewer();
    else openViewer(index);
  });
