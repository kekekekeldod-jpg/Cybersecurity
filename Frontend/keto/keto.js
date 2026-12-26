  let scrolling = document.getElementById('scrolling');

  function updateScrollbar() {
  let totalHeight;
  if (window.innerWidth > 576) {
    totalHeight = document.body.scrollHeight - window.innerHeight;
  } else {
    totalHeight = document.body.scrollHeight - window.innerHeight;
  }
  
  let progressHeight = (window.pageYOffset / totalHeight) * 100;
  scrolling.style.height = progressHeight + "%";
}

window.addEventListener('resize', updateScrollbar);
window.addEventListener('scroll', updateScrollbar);

updateScrollbar();

// Gun Shot Header-Effect

const narutoOne = document.getElementById('narutoOne');
const narutoTwo = document.getElementById('narutoTwo');
const shotAudio = new Audio('./audios/shot.mp3');


narutoOne.addEventListener("mouseenter", () => { 
  shotAudio.play();
  shotAudio.volume = 1;
});

narutoTwo.addEventListener("mouseenter", () => { 
  shotAudio.play();
  shotAudio.volume = 1;
});

// Scroll Effect Area

if (window.innerWidth > 1050 && !navigator.userAgent.match(/iPad|Macintoshi/i))
{
  const sr = ScrollReveal({
    distance: '65px',
    duration: 2600,
    delay: 450, 
  });

  sr.reveal('.ketoOne', {delay:200, origin:'bottom'});
  sr.reveal('.ketoPlan', {delay:200, origin:'bottom'});
  sr.reveal('.ketoTraining', {delay:200, origin:'bottom'});
  sr.reveal('.ketoPlan', {delay:200, origin:'bottom'});
  sr.reveal('.ketoExplanation', {delay:200, origin:'bottom'});
  sr.reveal('.ketoTrackerWrapper', {delay:200, origin:'top'});
  sr.reveal('.tracker-card', {delay:200, origin:'bottom'});
  sr.reveal('.footer-content', {delay:200, origin:'bottom'});
  sr.reveal('.scroli', {
    rotate: {
      x: 130,
      y: 200,
      z: 18
    }
  });
  sr.reveal('.aktuellGewichtWrapper', {
    rotate: {
      x: 230,
      y: 120,
      z: 53
    }
  });

  sr.reveal('.aktuellGewichtZweiWrapper', {
    rotate: {
      x: 340,
      y: 50,
      z: 128
    }
  });
    sr.reveal('.keinSixpackWrapper', {
    rotate: {
      x: 10,
      y: 160,
      z: 49
    }
  });
    sr.reveal('.neueHoffnungWrapper', {
    rotate: {
      x: 30,
      y: 235,
      z: 90
    }
  });
    sr.reveal('.scheisseWrapper', {
    rotate: {
      x: 130,
      y: 200,
      z: 18
    }
  });
      sr.reveal('.dontGiveUpAreaWrapper', {
    rotate: {
      x: 94,
      y: 20,
      z: 188
    }
  });
 
};