var Files = ["index.html", "css/style.css", "js/script.js", "js/emojis.js", "js/firebase.js", "js/update.js"];
var CheckEveryMs = 60000;
var Checking = false;
var UpdateReady = false;

function Read(file, mode) {
    return fetch(file, { cache: mode }).then(function (response) {
        if (!response.ok) throw new Error("Unavailable");
        return response.text();
    });
}

function ReadAll(mode) {
    return Promise.all(Files.map(function (file) { return Read(file, mode); }));
}

var Loaded = ReadAll("force-cache");

function IsBusy() {
    var input = document.getElementById("Input");
    var pending = document.getElementById("Pending");
    var auth = document.querySelector(".AuthContainer");
    var crop = document.getElementById("AvatarCropModal");

    return !!input.value.trim() || !pending.hidden || !crop.hidden ||
        (!auth.hidden && auth.contains(document.activeElement));
}

function ReloadWhenFree() {
    if (UpdateReady && !IsBusy()) location.reload();
}

function CheckForUpdate() {
    if (UpdateReady) return ReloadWhenFree();
    if (Checking || document.hidden) return;

    Checking = true;

    Promise.all([Loaded, ReadAll("no-cache")])
        .then(function (results) {
            UpdateReady = results[1].some(function (text, i) {
                return text !== results[0][i];
            });

            ReloadWhenFree();
        })
        .catch(function () {
            Loaded = ReadAll("force-cache");
            Loaded.catch(function () {});
        })
        .then(function () {
            Checking = false;
        });
}

Loaded.catch(function () {});

setInterval(CheckForUpdate, CheckEveryMs);
setInterval(ReloadWhenFree, 3000);

document.addEventListener("visibilitychange", CheckForUpdate);

CheckForUpdate();