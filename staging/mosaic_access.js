let fullJourney=false;
function upgradeMosaics(review){
  const linked=typeof stageSync!=='undefined';
  $('home').hidden=false;
  $('homeLevel').textContent=review?'Save preserved':'First 50 levels complete';
  $('welcome').textContent=(review?'Check your purchasing account or request a review. ':'')+
    'Sign in to buy or restore. Paid full game includes 100 Golden Gems and 5 Rare Gems once. Future levels included. Sanctuary locks apply.';
  $('homeSave').hidden=$('homeRestart').hidden=true;
  const button=$('homePlay');
  button.hidden=false;
  button.textContent=linked?'Test upgrade · £2.49 once':'Sign in to upgrade · £2.49 once';
  button.onclick=async()=>{
    if(!linked)return location.assign('/platform-preview/account.html');
    button.disabled=true;
    try{
      if((await stageSync.api('access')).owned)return location.reload();
      if(review){
        $('welcome').textContent='Ownership needs review. Your save is safe. Please contact support.';
        return;
      }
      await MysticInterface.checkout({type:'games',games:['mosaics']});
    }catch(error){$('welcome').textContent=error.message}
    finally{button.disabled=false}
  };
}
