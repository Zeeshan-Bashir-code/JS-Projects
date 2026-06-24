    const faqItem=document.querySelectorAll('.faqItem');
    
    faqItem.forEach(e => {

      const faqIcon = e.querySelector('.faqIcon');
      const faqAnswer = e.querySelector('.faqAnswer');


      e.children[1].style.display='none';

      faqIcon.addEventListener('click',()=>{

        if (faqAnswer.style.display==='block') {
          faqAnswer.style.display='none';
          faqIcon.classList.remove('rotateIcon');
        } 
        else {
          faqAnswer.style.display='block';
          faqIcon.classList.add('rotateIcon');
        }

      })

    });
