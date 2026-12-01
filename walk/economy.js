export const CAPACITY=20, FUEL_PRICE=3, GOODS_CAP=4;
export const newEconomy=()=>({money:40,fuel:4,wear:18,goods:0,job:null,deliveries:0,km:0});
export function consume(e,metres,offroad=false){
  if(!Number.isFinite(metres)||metres<=0)return;
  e.km+=metres/1000;
  e.fuel=Math.max(0,e.fuel-metres*(offroad?.00032:.00018));
  e.wear=Math.min(100,e.wear+metres*(offroad?.0014:.00055));
}
export function service(e,site,action){
  if(site!==0&&site!==1)return 'Brak punktu obsługi';
  if(action==='job'){
    if(!e.job){e.job={from:site,to:1-site,pay:22+e.deliveries%3*3};return 'Przyjęto transport materiałów';}
    if(e.job.to!==site)return 'Dostarcz ładunek do drugiej osady';
    e.money+=e.job.pay;e.deliveries++;e.job=null;return 'Dostarczono ładunek. Wypłacono wynagrodzenie';
  }
  if(action==='fuel'){
    const litres=Math.min(CAPACITY-e.fuel,Math.floor(e.money/FUEL_PRICE),5);
    if(litres<=0)return 'Brak pieniędzy lub pełny bak';
    e.fuel+=litres;e.money-=litres*FUEL_PRICE;return 'Zatankowano '+litres.toFixed(1)+' l';
  }
  if(action==='repair'){
    if(e.wear<=0)return 'Samochód jest sprawny';
    if(e.money<12)return 'Naprawa kosztuje 12 kor.';
    e.money-=12;e.wear=Math.max(0,e.wear-25);return 'Naprawiono samochód';
  }
  if(action==='buy'){
    const price=site===0?5:11;
    if(e.goods>=GOODS_CAP||e.money<price)return 'Brak miejsca lub pieniędzy';
    e.money-=price;e.goods++;return 'Kupiono skrzynię towaru';
  }
  if(action==='sell'){
    if(!e.goods)return 'Brak towaru';
    e.goods--;e.money+=site===0?4:9;return 'Sprzedano skrzynię towaru';
  }
  return 'Nieznana usługa';
}
export function validEconomy(e){
  return !!e&&['money','fuel','wear','goods','deliveries','km'].every(k=>typeof e[k]==='number'&&Number.isFinite(e[k])&&e[k]>=0)&&e.fuel<=CAPACITY&&e.wear<=100&&Number.isInteger(e.goods)&&e.goods<=GOODS_CAP&&Number.isInteger(e.deliveries)&&(e.job===null||(e.job&&[0,1].includes(e.job.from)&&e.job.to===1-e.job.from&&Number.isFinite(e.job.pay)&&e.job.pay>=0&&e.job.pay<=100));
}
