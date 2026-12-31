const video = document.getElementById('bg-video');

export function startVideo() {
   
    video.play().catch(error => {
        if (error.name !== "AbortError"){
            console.error(error);
        }
    })
}

export function stopVideo() {

    video.pause();
}