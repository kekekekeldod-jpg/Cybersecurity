const ketoCountLabel = document.getElementById('dontGiveUpAreaCount');
const ketoBtn = document.getElementById('dontGiveUpAreaBtn');
const aktuellesDatum = String("Start-Datum: 26.12.2026");

let countNumber = Number(localStorage.getItem("countNumber")) || 0;

ketoCountLabel.textContent = `${countNumber} Tage`


ketoBtn.onclick = function() {

    let today = new Date().toLocaleDateString("de-DE");
    let lastClickDate = localStorage.getItem("lastClickDate");

    if (lastClickDate !== today) {

    countNumber++;

    localStorage.setItem("countNumber", countNumber);
    localStorage.setItem("lastClickDate", today);

    ketoCountLabel.textContent = `${countNumber} Tage`;

    console.log("Der KLick hat funktioniert!");

     } else {

    swal({
    className: "swal-info",
    title: "Stopp 🥳",
    text: `Am heutigen Tag den, ${today}, hast du schon bereits ${countNumber} Tage hinter dir. Wow, weiter so! ${aktuellesDatum}`,
    icon: "error",
    button: "Ok",
      });

     console.log(`Am heutigen Tag den, ${today}, hast du schon bereits ${countNumber} Tage hinter dir. Wow, weiter so!`);
     }
}



