// Presentation only. The caller supplies live balances, artwork and actions.
// Each department returns three shelf rows, with one or two offers per row.
function createIllustratedShop({departments,balances,funding,subtitle}){
  const dialog=document.createElement('dialog');
  dialog.className='illustrated-shop';
  dialog.setAttribute('aria-label','Mystic Shop');
  dialog.innerHTML=`
    <div class="shop-room">
      <h2>Mystic Shop</h2>
      <button class="shop-exit" aria-label="Close shop" autofocus>×</button>
      <div class="shop-totals" role="status"></div>
      <div class="shop-stock"></div>
      <nav aria-label="Shop departments"></nav>
      <footer><span></span></footer>
    </div>`;
  document.body.append(dialog);
  const find=s=>dialog.querySelector(s);
  const nav=find('nav'),stock=find('.shop-stock');
  let current=Object.keys(departments)[0];
  find('.shop-exit').onclick=()=>dialog.close();
  find('footer span').textContent=subtitle;
  if(funding){
    const button=document.createElement('button');
    button.id='testFunds';
    button.textContent='Add test funds';
    button.onclick=funding;
    find('footer').append(button);
  }
  function render(){
    const totals=find('.shop-totals');
    totals.replaceChildren();
    for(const {icon,label,value} of balances()){
      const amount=document.createElement('span');
      amount.append(icon,' '+value+' '+label);
      totals.append(amount);
    }
    for(const button of nav.children)button.setAttribute('aria-pressed',String(button.dataset.tab===current));
    stock.replaceChildren();
    stock.classList.toggle('shop-gallery',current==='Unlocks'||current==='Games');
    stock.classList.toggle('shop-games',current==='Games');
    for(const row of departments[current]()){
      const shelf=document.createElement('div');
      shelf.className='shop-shelf';
      for(const {title,detail,art,held,onChoose,locked,priceIcon,priceAmount,priceLabel,hideTitle,receiveIcon,receiveAmount,image,status} of row){
        const item=document.createElement(onChoose?'button':'div');
        item.className='shop-item';
        if(onChoose){
          item.onclick=onChoose;
          item.disabled=!!locked;
        }
        if(image){
          const picture=document.createElement('img');
          picture.className='shop-gallery-image';picture.src=image;picture.alt='';picture.decoding='async';
          item.append(picture);
          const caption=document.createElement('strong');caption.textContent=title;item.append(caption);
          if(status){const note=document.createElement('small');note.textContent=status;item.append(note);}
          shelf.append(item);continue;
        }
        if(art){
          const display=document.createElement('div');
          display.className='shop-art';
          display.append(art);
          if(held!==undefined){
            const badge=document.createElement('span');
            badge.textContent='×'+held;
            badge.setAttribute('aria-label',held+' held');
            display.append(badge);
          }
          item.append(display);
        }
        const plaque=document.createElement('div');
        plaque.className='shop-plaque';
        const name=document.createElement('strong');
        name.textContent=title;
        if(hideTitle){name.hidden=true;item.setAttribute('aria-label',title+' · '+(locked||priceLabel||detail));}
        const price=document.createElement('span');
        if(!locked&&priceIcon){price.className='shop-icon-price';price.setAttribute('aria-label',priceLabel||detail);if(receiveIcon){price.append(receiveIcon,document.createTextNode(String(receiveAmount)+' = '),priceIcon,document.createTextNode(String(priceAmount)));}else price.append(priceIcon,document.createTextNode(String(priceAmount)));}else price.textContent=locked||detail;
        plaque.append(name,price);
        item.append(plaque);
        shelf.append(item);
      }
      stock.append(shelf);
    }
  }
  for(const name of Object.keys(departments)){
    const tab=document.createElement('button');
    tab.dataset.tab=name;
    tab.textContent=name;
    tab.onclick=()=>{current=name;render()};
    nav.append(tab);
  }
  return {
    open(){
      render();
      dialog.showModal();
      dialog.scrollTop=0;
    },
    refresh(){
      if(!dialog.open)return;
      const before=[...stock.querySelectorAll('button')].indexOf(document.activeElement);
      render();
      stock.querySelectorAll('button')[before]?.focus({preventScroll:true});
    },
    get visible(){return dialog.open}
  };
}
