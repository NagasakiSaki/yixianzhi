// Only the loopback server loads this adapter. No AI supplier is called.
AI.capabilities=async()=>({TRYON:{available:true},RECOMMEND:{available:true}});
AI.recommend=async(items,around,context)=>WardrobeModel.recommend(items,around,context,Store.get().profile.pref);
AI.localCollage=async(snapshot,selectionHash)=>{
  const guard=AI.guard();
  const image=await board.snapshot(snapshot.items,snapshot.layout);
  guard();
  const record={
    id:'h_'+crypto.randomUUID(),kind:'collage',selectionHash,image,
    time:snapshot.time,modelId:snapshot.model.id,outfitId:snapshot.outfitId,
    scene:snapshot.context.scene,context:snapshot.context,items:snapshot.items.map(i=>i.id)
  };
  if(Store.set({history:[record,...Store.get().history].slice(0,1000)})===false)throw Error('拼贴保存失败');
  await LocalState.flush();
  return {image,record};
};
