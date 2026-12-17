(async()=>{
 if(!Store.get().account?.token)await LocalState.activate('local@yixianzhi.app','desktop-preview',null);
 const first=!Store.get().onboarded;
 if(first)Store.set({onboarded:true});
 await LocalState.flush();
 await AppNav.replace(first&&!Store.get().outfitDraft?'tryon.html?items=f-daily-02-top,f-daily-02-bottom,f-date-08-shoes':'tryon.html');
})().catch(()=>{location.replace('login.html')});