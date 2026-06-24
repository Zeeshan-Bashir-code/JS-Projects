 let input = document.getElementById('input');
 let grams = document.getElementById('grams');
 let kilograms = document.getElementById('kilograms');
 let button = document.getElementById('btn');

 button.addEventListener('click', ()=>{
  let value=input.value.trim();

  if (value === '') {
    alert('Please enter a value');
    return;
  }

  let pounds = Number(value);
  
  grams.innerHTML = (pounds * 453.592).toFixed(2) + ' g';
  kilograms.innerHTML = (pounds * 0.453592).toFixed(3) + ' kg';

 });
  

 

  



 
 
