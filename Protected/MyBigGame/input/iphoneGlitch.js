import { stopVideo } from "../../videos/startVideoAuto.js";

export function iosSoftwareGlitch() {


if (navigator.userAgent.match(/iphone|Android/i)) {

    stopVideo();
}

}



