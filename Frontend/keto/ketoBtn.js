const ketoCountLabel = document.getElementById('dontGiveUpAreaCount');
const ketoBtn = document.getElementById('dontGiveUpAreaBtn');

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

     console.log("Der Klick hat funktioniert!");

     } else {

    swal({
    className: "swal-info",
    title: "Stopp 🫤",
    text: "Du hast schon bereits geklickt",
    icon: "error",
    button: "Ok",
      });

      console.log("Du hast schon bereits den Tag erfolgreich absolviert");
     }
}



