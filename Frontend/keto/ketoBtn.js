const ketoCountLabel = document.getElementById('dontGiveUpAreaCount');
const ketoBtn = document.getElementById('dontGiveUpAreaBtn');
const aktuellesDatum = String("Start-Datum: 26.12.2026");

let countNumber = Number(localStorage.getItem("countNumber")) || 0;

ketoCountLabel.textContent = `${countNumber} Tage`


ketoBtn.onclick = function() {

    let today = new Date();
    let startDatum = new Date(2026, 11, 26);
    let endDatum = new Date(2027, 0, 25);

    let oneDaysek = 1000 * 60 * 60 * 24;

    let ergebnis = Math.floor((today - startDatum) / (oneDaysek) + 1);

    let ergebnisEnd = Math.floor((endDatum - startDatum) / (oneDaysek) + 1);
    
    if (countNumber >= ergebnisEnd) {
      return;
    }

    console.log(`Wow, du hast bislang ${ergebnis} Tage hinter dir`);

    if (countNumber < ergebnis) {

    countNumber++;

    localStorage.setItem("countNumber", countNumber);

    ketoCountLabel.textContent = `${countNumber} Tage`;

    console.log("Der Klick hat funktioniert!");

     } else {

    swal({
    className: "swal-info",
    title: "Stopp 🥳",
    text: `Am heutigen Tag den, ${today.toLocaleDateString("de-De")}, hast du schon bereits ${countNumber} Tage hinter dir. Wow, weiter so! ${aktuellesDatum}`,
    icon: "error",
    button: "Ok",
      });

    console.log(`Am heutigen Tag den, ${today.toLocaleDateString("de-DE")}, hast du schon bereits ${countNumber} Tage hinter dir. Wow, weiter so!`);

 }

 if (countNumber >= ergebnisEnd){

  swal({
    className: "swal-info",
    title: "Gewonnen 🥳",
    text: `Am heutigen Tag den, ${today.toLocaleDateString("de-De")}, hast du ${countNumber} Tage erfolgreich geschafft`,
    icon: "success",
    button: "Ok",
      });

   console.log("Krass, heute hast du dein Ziel erreicht");
 }

}




