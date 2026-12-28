import { Auth, Db, RealtimeDb } from "./firebase.js";
import { EmojiShortcodes } from "./emojis.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    deleteUser
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

import {
    doc,
    getDoc,
    runTransaction,
    serverTimestamp,
    updateDoc,
    collection,
    query,
    orderBy,
    limit,
    startAfter,
    getDocs,
    endAt,
    onSnapshot,
    addDoc,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

import {
    ref as DatabaseRef,
    push as DatabasePush,
    onValue as OnDatabaseValue,
    onDisconnect,
    set as SetDatabaseValue,
    update as UpdateDatabaseValues,
    remove as RemoveDatabaseValue,
    serverTimestamp as DatabaseServerTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

var AuthContainer = document.querySelector(".AuthContainer");

var ChatContainer = document.getElementById("ChatContainer");
var Scroller = document.getElementById("Scroller");
var ChatStatus = document.getElementById("ChatStatus");
var Page = document.getElementById("Page");
var Notice = document.getElementById("Notice");
var Input = document.getElementById("Input");
var InputWrap = document.getElementById("InputWrap");
var InputMirror = document.getElementById("InputMirror");
var Composer = document.querySelector(".Composer");
var ReplyBar = document.getElementById("ReplyBar");
var Menu = document.getElementById("Menu");
var EmojiSuggest = document.getElementById("EmojiSuggest");
var PendingBar = document.getElementById("Pending");
var FileInput = document.getElementById("File");
var AttachButton = document.getElementById("Attach");
var PendingImages = [];
var ImageBatch = 0;
var PreparingImage = 0;
var ImageLengthLimit = 240000;

var NativeEmoji = window.matchMedia("(pointer: coarse)").matches;
var BootWaits = null;
var BootFinishing = false;
var BootWaitLimit = 15000;

var ProfileSettingsButton = document.getElementById("ProfileSettingsButton");
var ChatSignOutButton = document.getElementById("ChatSignOutButton");

var SignInView = document.getElementById("SignInView");
var SignUpView = document.getElementById("SignUpView");
var AuthenticatedView = document.getElementById("AuthenticatedView");

var SignInForm = document.getElementById("SignInForm");
var SignUpForm = document.getElementById("SignUpForm");
var ProfileForm = document.getElementById("ProfileForm");

var SignInMessage = document.getElementById("SignInMessage");
var SignUpMessage = document.getElementById("SignUpMessage");
var ProfileMessage = document.getElementById("ProfileMessage");

var SignInButton = document.getElementById("SignInButton");
var SignUpButton = document.getElementById("SignUpButton");
var SaveProfileButton = document.getElementById("SaveProfileButton");
var CloseProfileSettings = document.getElementById("CloseProfileSettings");

var AuthenticatedMessage = document.getElementById("AuthenticatedMessage");

var ShowSignUp = document.getElementById("ShowSignUp");
var ShowSignIn = document.getElementById("ShowSignIn");

var ProfileUsername = document.getElementById("ProfileUsername");
var ProfileDisplayName = document.getElementById("ProfileDisplayName");

var ProfileAvatarFile = document.getElementById("ProfileAvatarFile");
var ProfileAvatarPreview = document.getElementById("ProfileAvatarPreview");

var AvatarCropModal = document.getElementById("AvatarCropModal");
var AvatarCropViewport = document.querySelector(".AvatarCropViewport");
var AvatarCropImage = document.querySelector(".AvatarCropImage");
var AvatarCropMask = document.querySelector(".AvatarCropMask");
var AvatarCropZoomOut = document.querySelector(".AvatarCropZoomOut");
var AvatarCropZoomIn = document.querySelector(".AvatarCropZoomIn");
var AvatarCropRotate = document.querySelector(".AvatarCropRotate");
var AvatarCropZoom = document.getElementById("AvatarCropZoom");
var AvatarCropClose = document.querySelector(".AvatarCropClose");
var AvatarCropCancel = document.querySelector(".AvatarCropCancel");
var AvatarCropSave = document.querySelector(".AvatarCropSave");

var MessagePageSize = 30;
var MessageLengthLimit = 10000;
var JumpPageLimit = 20;
var MaximumAvatarSize = 5 * 1024 * 1024;
var AvatarOutputSize = 160;

var LoadingScreen = document.getElementById("LoadingScreen");
var LoadingTimer = null;
var LoadingFallbackMs = 20000;

function ShowLoading() {
    LoadingScreen.hidden = false;
    clearTimeout(LoadingTimer);
    LoadingTimer = setTimeout(HideLoading, LoadingFallbackMs);
}

function HideLoading() {
    clearTimeout(LoadingTimer);
    LoadingScreen.hidden = true;
}

LoadingTimer = setTimeout(HideLoading, LoadingFallbackMs);

var SignUpInProgress = false;
var CurrentUser = null;
var CurrentProfile = null;

var ById = Object.create(null);
var Parents = Object.create(null);
var ParentListeners = new Map();
var ProfileCache = new Map();
var ProfileListeners = new Map();

var ReplyingTo = null;
var Editing = null;

var ChatSession = 0;
var MessagePages = [];
var OldestSnapshot = null;
var HasMoreMessages = false;
var IsLoadingOlder = false;
var LatestLoaded = false;
var LoadError = "";
var PendingJump = null;
var Stuck = true;

var PresenceConnectedUnsubscribe = null;
var PresenceConnectionRef = null;
var PresenceUserId = null;
var PresenceInactivityTimeout = null;
var PresenceLastActiveWriteAt = 0;
var PresenceLastPointerMoveAt = 0;
var CurrentPresenceStatus = null;
var PresenceActivityListenersAttached = false;

var CurrentAvatarUrl = "";
var SelectedAvatarUrl = "";
var CropImage = null;
var CropImageUrl = null;
var CropSize = 0;
var CropZoom = 1;
var CropRotation = 0;
var CropOffsetX = 0;
var CropOffsetY = 0;
var CropPointers = new Map();
var CropBackdropPressed = false;

var Icons = {
    plus:     '<path d="M5 12h14M12 5v14"/>',
    reply:    '<path d="M20 20v-7a4 4 0 0 0-4-4H4"/><path d="M9 14 4 9l5-5"/>',
    pencil:   '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    copy:     '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    trash:    '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'
};

function Icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + Icons[name] + '</svg>';
}

function TrackMedia(el) {
    if (!BootWaits) return;
    BootWaits.push(new Promise(function (resolve) {
        ["load", "error", "loadeddata"].forEach(function (type) {
            el.addEventListener(type, resolve, { once: true });
        });
    }));
}

function BeginWait() {
    if (!BootWaits) return function () {};
    var finish;
    BootWaits.push(new Promise(function (resolve) { finish = resolve; }));
    return finish;
}

var Statuses = new Map();
var TypingUids = [];
var PeopleUnsubscribe = null;
var TypingRef = null;
var TypingTimer = null;
var Unseen = 0;
var DividerSeen = true;
var UnreadId = null;

function Make(tag, className, text, parent) {
    var el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
}

var PeopleButton = Make("button", "Button Secondary HeaderAction", "Online");
PeopleButton.type = "button";
document.querySelector(".ChatHeaderActions").prepend(PeopleButton);
var TypingLine = Make("div", "Typing", "");
TypingLine.setAttribute("aria-live", "polite");
Composer.prepend(TypingLine);
var JumpButton = Make("button", "Button Secondary JumpButton", "", document.querySelector(".Field"));
JumpButton.type = "button";
JumpButton.hidden = true;
var Popup = Make("div", "Popup", "", document.body);
Popup.hidden = true;

PeopleButton.addEventListener("click", function () { OpenUser(""); });
Popup.addEventListener("click", function (e) { if (e.target === Popup) Popup.hidden = true; });
JumpButton.addEventListener("mousedown", function (e) { e.preventDefault(); });
JumpButton.addEventListener("click", function () { ScrollToBottom(); });
document.addEventListener("visibilitychange", function () { SyncJump(); });

function OpenUser(uid) {
    CloseMenu();
    if (uid) EnsureProfileListener(uid);
    Popup.dataset.uid = uid;
    Popup.hidden = false;
    DrawPopup();
}

function PersonAvatar(uid, parent) {
    var wrap = Make("span", "Person", "", parent);
    wrap.appendChild(Avatar(GetUser(uid), uid));
    Make("i", "Dot " + (Statuses.get(uid) || "Offline"), "", wrap);
}

function DrawPopup() {
    if (Popup.hidden) return;
    var uid = Popup.dataset.uid;
    Popup.textContent = "";
    var card = Make("div", "PopupCard", "", Popup);
    var close = Make("button", "Button Secondary", "Close");
    close.type = "button";
    close.onclick = function () { Popup.hidden = true; };

    if (uid) {
        var profile = ProfileCache.get(uid) || {};
        PersonAvatar(uid, card);
        SetEmojiText(Make("h2", "", "", card), GetUser(uid).name);
        if (profile.Username) Make("p", "", "@" + profile.Username, card);
        Make("p", "", Statuses.get(uid) || "Offline", card);
        if (profile.CreatedAt && profile.CreatedAt.toDate) {
            Make("p", "", "Joined " + profile.CreatedAt.toDate().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }), card);
        }
    } else {
        Make("h2", "", "Online now", card);
        if (!Statuses.size) Make("p", "", "Nobody is showing as online.", card);
        Statuses.forEach(function (status, id) {
            var row = Make("button", "PersonRow", "", card);
            row.type = "button";
            PersonAvatar(id, row);
            SetEmojiText(Make("span", "", "", row), GetUser(id).name);
            Make("small", "", status, row);
            row.onclick = function () { OpenUser(id); };
        });
    }
    card.appendChild(close);
}

function DrawPeople() {
    PeopleButton.textContent = Statuses.size + " online";
    KeepBottom(function () {
        var count = TypingUids.length;
        TypingLine.classList.toggle("Active", !!count);
        TypingLine.textContent = "";
        if (!count) return;
        var dots = Make("span", "TypingDots", "", TypingLine);
        for (var i = 0; i < 3; i++) Make("i", "", "", dots);
        var line = Make("span", "", "", TypingLine);
        if (count > 3) {
            line.textContent = "Several people are typing";
            return;
        }
        TypingUids.forEach(function (uid, i) {
            if (i) line.append(i === count - 1 ? " and " : ", ");
            SetEmojiText(Make("b", "", "", line), GetUser(uid).name);
        });
        var word = count === 1 && (ProfileCache.get(TypingUids[0]) || {}).TypingText;
        line.append((count === 1 ? " is " : " are ") + (word || "typing"));
    });
    DrawPopup();
}

function WatchPeople() {
    PeopleUnsubscribe = OnDatabaseValue(DatabaseRef(RealtimeDb, "Presence"), function (snapshot) {
        var all = snapshot.val() || {};
        Statuses = new Map();
        TypingUids = [];
        Object.keys(all).forEach(function (uid) {
            var connections = Object.values(all[uid]);
            var online = connections.some(function (c) { return c.Status === "Online"; });
            Statuses.set(uid, online ? "Online" : "Away");
            if (uid !== CurrentUser.uid && connections.some(function (c) { return c.Typing; })) TypingUids.push(uid);
            EnsureProfileListener(uid);
        });
        DrawPeople();
    }, function () {
        ShowNotice("Unable To Load Online Users.");
    });
}

function StopPeople() {
    if (PeopleUnsubscribe) PeopleUnsubscribe();
    PeopleUnsubscribe = null;
    Statuses = new Map();
    TypingUids = [];
    Popup.hidden = true;
    Unseen = 0;
    DividerSeen = true;
    JumpButton.hidden = true;
    DrawPeople();
}

function SetTyping(typing) {
    clearTimeout(TypingTimer);
    if (typing) TypingTimer = setTimeout(function () { SetTyping(false); }, 4000);
    var ref = PresenceConnectionRef;
    if (!ref || typing === (TypingRef === ref)) return;
    TypingRef = typing ? ref : null;
    UpdateDatabaseValues(ref, { Typing: typing || null }).catch(function () {});
}

function SyncJump() {
    if (Stuck) {
        Unseen = 0;
        if (!document.hidden) DividerSeen = true;
    }
    JumpButton.hidden = Stuck;
    JumpButton.textContent = Unseen ? "↓ " + Unseen + " new" : "↓ Latest";
}

function ClearDivider() {
    UnreadId = null;
    PlaceNewLine();
}

function PlaceNewLine() {
    var line = Page.querySelector(".NewLine");
    var item = UnreadId && GetItem(UnreadId);
    if (!item) {
        if (line) line.remove();
        return;
    }
    if (!line) line = Make("div", "DateLine NewLine", "New");
    if (line.nextElementSibling !== item) Page.insertBefore(line, item);
}

function NoteArrival(id) {
    var item = GetItem(id);
    if (!item || item !== Page.lastElementChild || item.dataset.uid === CurrentUser.uid) return;
    if (Stuck && !document.hidden) return;
    if (DividerSeen || !UnreadId) {
        UnreadId = id;
        DividerSeen = false;
        PlaceNewLine();
    }
    if (!Stuck) Unseen++;
    SyncJump();
}

function GetProfileFallback(uid) {
    return {
        Username: "Account Deleted",
        DisplayName: "Account Deleted",
        AvatarUrl: "",
        Uid: uid
    };
}

function GetUser(uid) {
    var profile = ProfileCache.get(uid);
    return {
        name: profile
            ? profile.DisplayName || profile.Username || "Account Unknown"
            : "Account Unknown",
        avatar: profile ? profile.AvatarUrl || "" : ""
    };
}

function SetAvatar(wrap, url) {
    var old = wrap.querySelector("img");
    if (old && old.getAttribute("src") === url) return;
    if (old) old.remove();
    if (!url) return;

    var img = document.createElement("img");
    img.draggable = false;
    img.onerror = function () { img.remove(); };
    TrackMedia(img);
    img.src = url;
    img.alt = "";
    wrap.appendChild(img);
}

function Avatar(user, uid) {
    var wrap = document.createElement("div");
    wrap.className = "Avatar";
    wrap.dataset.user = uid;
    SetAvatar(wrap, user.avatar);
    return wrap;
}

function SetAuthor(name, user) {
    SetEmojiText(name.querySelector(".Name"), user.name);
}

function EnsureProfileListener(uid) {
    if (!uid || ProfileListeners.has(uid)) return;

    var unsubscribe = onSnapshot(
        doc(Db, "Profiles", uid),
        function (snapshot) {
            if (snapshot.exists()) {
                ProfileCache.set(uid, Object.assign({}, snapshot.data(), { Uid: uid }));
                UpdateMessageProfiles(uid);
                return;
            }

            if (!snapshot.metadata.fromCache) {
                ProfileCache.set(uid, GetProfileFallback(uid));
                UpdateMessageProfiles(uid);
            }
        },
        function () {
            UpdateMessageProfiles(uid);
        }
    );

    ProfileListeners.set(uid, unsubscribe);
}

function StopProfileListeners() {
    ProfileListeners.forEach(function (unsubscribe) { unsubscribe(); });
    ProfileListeners.clear();
    ProfileCache.clear();
}

function UpdateMessageProfiles(uid) {
    var user = GetUser(uid);

    KeepPlace(function () {
        Page.querySelectorAll('.Item[data-uid="' + CSS.escape(uid) + '"]').forEach(function (item) {
            SetAvatar(item.querySelector(".Main .Avatar"), user.avatar);
            SetAuthor(item.querySelector(".DisplayName"), user);
        });

        Object.keys(ById).concat(Object.keys(Parents)).forEach(function (id) {
            var m = Find(id);
            if (m && m.uid === uid) RefreshPreviews(id);
        });

        if (ReplyingTo !== null) DrawBar();
        DrawPeople();
    });
}

var HighlightTimer;
var JumpLock = null;

function CenterOn(el) {
    var itemRect = el.getBoundingClientRect();
    var scrollerRect = Scroller.getBoundingClientRect();
    var space = Math.max(8, (Scroller.clientHeight - itemRect.height) / 2);
    var moved = itemRect.top - scrollerRect.top - space;
    if (Math.abs(moved) >= 1) Scroller.scrollBy({ top: moved, behavior: "instant" });
}

function ReleaseJump() {
    JumpLock = null;
}

function HoldJump(el) {
    var lock = { el: el, until: Date.now() + 3000 };
    JumpLock = lock;

    function step() {
        if (JumpLock !== lock) return;
        if (!el.isConnected || ChatContainer.hidden || Date.now() > lock.until) {
            JumpLock = null;
            return;
        }
        Stuck = false;
        CenterOn(el);
        requestAnimationFrame(step);
    }

    step();
}

["touchstart", "wheel", "pointerdown", "keydown"].forEach(function (type) {
    document.addEventListener(type, ReleaseJump, { capture: true, passive: true });
});

function GetItem(id) {
    return document.getElementById("m" + id);
}

function JumpTo(id) {
    var el = GetItem(id);
    if (!el) {
        if (Parents[id] === null) return;
        PendingJump = { id: id, pages: 0 };
        ContinueJump();
        return;
    }

    if (el.classList.contains("Deferred")) RevealOlder();

    Stuck = false;
    HoldJump(el);

    clearTimeout(HighlightTimer);
    var old = document.querySelector(".Item.Highlight");
    if (old && old !== el) old.classList.remove("Highlight");
    el.classList.add("Highlight");
    HighlightTimer = setTimeout(function () {
        el.classList.remove("Highlight");
    }, 2500);
}

function ContinueJump() {
    if (!PendingJump) return;
    var id = PendingJump.id;

    if (GetItem(id)) {
        PendingJump = null;
        JumpTo(id);
        return;
    }
    if (IsLoadingOlder || !LatestLoaded) return;

    if (!HasMoreMessages || PendingJump.pages >= JumpPageLimit) {
        PendingJump = null;
        ShowNotice("Unable To Reach That Message.");
        return;
    }

    PendingJump.pages++;
    LoadOlderMessages();
}

var InlineStyle = /\*\*\*(?=[^\s*])(.*?[^\s*])\*\*\*|\*\*(?=\S)(.*?\S)\*\*(?!\*)|\*(?=[^\s*])(.*?[^\s*])\*(?!\*)|__(?=[^\s_])(.*?[^\s_])__(?!_)|~~(?=[^\s~])(.*?[^\s~])~~(?!~)/;

var SpoilerStyle = /\|\|(?=[^\s|])(.*?[^\s|])\|\|/;

var LinkStyle = /\[([^\]\n]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)|(?<![\w/.])(?:https?:\/\/|www\.)[^\s<]+/i;

function TrimLink(url) {
    while (/[.,!?;:'"*\\\]]$/.test(url) ||
           (/\)$/.test(url) && url.split(")").length > url.split("(").length)) {
        url = url.slice(0, -1);
    }
    return url;
}

var TwemojiBase = "https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/";

var EmojiPattern = /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:[\u{E0020}-\u{E007E}]+\u{E007F})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;

var BareTextSymbols = ["\u00A9", "\u00AE", "\u2122"];

var EmojiFileFixes = {
    "1f441-fe0f-200d-1f5e8-fe0f": "1f441-200d-1f5e8"
};

function EmojiFile(emoji) {
    var points = Array.from(emoji).map(function (c) { return c.codePointAt(0); });
    if (emoji.indexOf("\u200D") === -1) {
        points = points.filter(function (p) { return p !== 0xFE0F; });
    }
    var name = points.map(function (p) { return p.toString(16); }).join("-");
    return EmojiFileFixes[name] || name;
}

function EmojiImage(emoji) {
    var img = document.createElement("img");
    img.className = "Emoji";
    img.alt = emoji;
    img.draggable = false;
    img.onerror = function () { img.replaceWith(document.createTextNode(emoji)); };
    TrackMedia(img);
    img.src = TwemojiBase + EmojiFile(emoji) + ".svg";
    return img;
}

function AppendText(el, text, raw) {
    if (!raw) text = ReplaceShortcodes(text);

    if (NativeEmoji) {
        if (text) el.appendChild(document.createTextNode(text));
        return;
    }

    var last = 0;

    Array.from(text.matchAll(EmojiPattern)).forEach(function (match) {
        if (BareTextSymbols.indexOf(match[0]) !== -1) return;
        if (match.index > last) el.appendChild(document.createTextNode(text.slice(last, match.index)));
        el.appendChild(EmojiImage(match[0]));
        last = match.index + match[0].length;
    });

    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
}

function SetEmojiText(el, text) {
    el.textContent = "";
    AppendText(el, text);
}

function IsEmojiOnly(text) {
    var count = 0;
    var rest = text.replace(EmojiPattern, function (match) {
        if (BareTextSymbols.indexOf(match) !== -1) return "x";
        count++;
        return "";
    });
    return count > 0 && count <= 27 && !/\S/.test(rest.replace(/[\u200B-\u200D\uFE0F]/g, ""));
}

var ShortcodePattern = /:([a-z0-9_+-]+):/gi;

function ReplaceShortcodes(text) {
    return text.replace(ShortcodePattern, function (match, name) {
        var key = name.toLowerCase();
        return Object.prototype.hasOwnProperty.call(EmojiShortcodes, key) ? EmojiShortcodes[key] : match;
    });
}

function WriteInline(el, text, preview, inLink) {
    function at(m) { return m ? m.index : Infinity; }

    while (true) {
        var style = text.match(InlineStyle);
        var link = inLink ? null : text.match(LinkStyle);
        var spoiler = text.match(SpoilerStyle);
        var first = Math.min(at(spoiler), at(link), at(style));
        if (first === Infinity) break;

        if (spoiler && spoiler.index === first) {
            AppendText(el, text.slice(0, spoiler.index));
            var hidden = document.createElement("span");
            hidden.className = "Spoiler";
            if (!preview) {
                hidden.addEventListener("click", function () {
                    this.classList.add("Revealed");
                });
            }
            WriteInline(hidden, spoiler[1], preview, inLink);
            el.appendChild(hidden);
            text = text.slice(spoiler.index + spoiler[0].length);
        } else if (link && link.index === first) {
            var named = link[2] !== undefined;
            var shown = named ? link[1] : TrimLink(link[0]);
            var url = named ? link[2] : shown.replace(/^www\./i, "https://www.");
            AppendText(el, text.slice(0, link.index));
            var anchor = document.createElement(preview ? "span" : "a");
            if (preview) {
                anchor.className = "Link";
            } else {
                anchor.href = url;
                anchor.target = "_blank";
                anchor.rel = "noopener noreferrer";
            }
            if (named) WriteInline(anchor, shown, preview, true);
            else anchor.textContent = shown;
            el.appendChild(anchor);
            text = text.slice(link.index + (named ? link[0].length : shown.length));
        } else {
            AppendText(el, text.slice(0, style.index));
            var outer = document.createElement(style[3] !== undefined ? "em" : style[4] !== undefined ? "u" : style[5] !== undefined ? "s" : "strong");
            var inner = outer;
            if (style[1] !== undefined) inner = outer.appendChild(document.createElement("em"));
            WriteInline(inner, style[1] || style[2] || style[3] || style[4] || style[5], preview, inLink);
            el.appendChild(outer);
            text = text.slice(style.index + style[0].length);
        }
    }
    AppendText(el, text);
}

function WriteText(el, text) {
    text.split("\n").forEach(function (line) {
        var row = document.createElement("div");
        row.className = "Line";

        var quote = line.match(/^> (.*)$/);
        if (quote) {
            row.className = "Line Quote";
            line = quote[1];
        }

        var target = row;
        var bullet = line.match(/^- (.*)$/);
        if (bullet) {
            target = row.appendChild(document.createElement("div"));
            target.className = "Bullet";
            line = bullet[1];
        }

        WriteInline(target, line);
        el.appendChild(row);
    });
}

function Find(id) {
    return ById[id] || Parents[id] || null;
}

function AttachmentHint() {
    return window.matchMedia("(pointer: coarse)").matches
        ? "Tap to see attachment"
        : "Click to see attachment";
}

function DrawPreview(reply, id) {
    var target = Find(id);
    var deleted = !target && Parents[id] === null;
    reply.className = target ? "Reply" : deleted ? "Reply Deleted" : "Reply Loading";
    reply.textContent = "";

    var row = document.createElement("div");
    row.className = "Message";
    var text = document.createElement("div");
    text.className = "ReplyText";

    if (target) {
        var user = GetUser(target.uid);
        row.appendChild(Avatar(user, target.uid));
        var name = document.createElement("span");
        name.className = "ReplyName";
        name.dataset.user = target.uid;
        SetEmojiText(name, user.name);
        text.appendChild(name);
        var snippet = document.createElement("span");
        snippet.className = "ReplySnippet ReplyJump";
        snippet.addEventListener("click", function () {
            JumpTo(id);
            if (document.activeElement === snippet) snippet.blur();
        });
        var preview = ShownText(target).replace(/^> /gm, "").replace(/^- /gm, "");
        if (preview) {
            preview = preview.replace(/\s*\n\s*/g, " ").trim();
            snippet.Preview = preview;
            WriteInline(snippet, preview, true);
        } else if (target.hidden || target.images.length) {
            snippet.classList.add("ReplyAttachment");
            snippet.textContent = AttachmentHint();
        } else {
            snippet.textContent = "Message";
        }
        text.appendChild(snippet);
    } else if (deleted) {
        text.textContent = "Original message was deleted";
    } else {
        WatchParent(id);
    }

    row.appendChild(text);
    reply.appendChild(row);
}

function MarkMention(item, replyTo) {
    var target = replyTo ? Find(replyTo) : null;
    item.classList.toggle("Mentioned", !!target && !!CurrentUser &&
        target.uid === CurrentUser.uid && item.dataset.uid !== CurrentUser.uid);
}

function FitSnippet(snippet) {
    if (!snippet || !snippet.Preview) return;
    function draw(text) {
        snippet.textContent = "";
        WriteInline(snippet, text, true);
    }
    function fits() {
        return snippet.scrollWidth <= snippet.clientWidth;
    }
    draw(snippet.Preview);
    if (!snippet.clientWidth || fits() || /[*_~|\[]/.test(snippet.Preview)) return;
    var characters = Array.from(snippet.Preview);
    var low = 0;
    var high = characters.length;
    while (low < high) {
        var middle = Math.ceil((low + high) / 2);
        draw(characters.slice(0, middle).join("").trim() + "\u2026");
        if (fits()) low = middle;
        else high = middle - 1;
    }
    draw(characters.slice(0, low).join("").trim() + "\u2026");
}

function RefreshPreviews(id) {
    document.querySelectorAll('.Reply[data-target="' + CSS.escape(id) + '"]').forEach(function (reply) {
        DrawPreview(reply, id);
        FitSnippet(reply.querySelector(".ReplySnippet"));
        MarkMention(reply.closest(".Item"), id);
    });
}

function AddMedia(content, el) {
    content.appendChild(el);
}

var KlipyKey = "hebQZvSnaFfzn7WhdgMNkcrDly9fMUOPFNRWKHAod4FclcsENR8YmDuV2VtlaErS";

var KlipyMedia = /(?<![\w/.-])https?:\/\/static\d*\.klipy\.com\/[^\s<]+/i;

var KlipyPage = /(?<![\w/.-])(?:https?:\/\/)?(?:www\.)?klipy\.com\/gifs?\/([\w-]+)[^\s<]*/i;

var Protected = /(\|\|.*?\|\||\[[^\]\n]+\]\([^\s]*\))/;

var GifCount = 0;

function FindGif(value) {
    var text = value.replace(new RegExp(Protected.source, "g"), " ");
    var media = text.match(KlipyMedia);
    var page = text.match(KlipyPage);

    if (media && (!page || media.index < page.index)) return { url: TrimLink(media[0]), slug: null };
    if (page && KlipyKey) return { url: TrimLink(page[0]), slug: page[1] };
    return null;
}

function ShowGif(content, url, width, height, full, failed) {
    var video = /\.(mp4|webm)$/i.test(url.split("?")[0]);
    var el = document.createElement(video ? "video" : "img");
    el.className = "Gif";
    el.draggable = false;
    el.onerror = function () {
        if (!el.isConnected) return;
        KeepPlace(failed);
    };
    TrackMedia(el);
    el.src = url;
    if (full) el.dataset.full = full;
    if (video) {
        el.autoplay = true;
        el.loop = true;
        el.muted = true;
        el.setAttribute("playsinline", "");
    } else {
        el.alt = "";
    }
    if (width && height) {
        var scale = Math.min(1, 270 / width, 225 / height);
        el.style.width = Math.round(width * scale) + "px";
        el.style.aspectRatio = width + " / " + height;
    }
    AddMedia(content, el);
}

function ShownText(m) {
    if (!m.hidden) return m.text;

    var parts = m.text.split(Protected);
    for (var i = 0; i < parts.length; i += 2) {
        if (parts[i].indexOf(m.hidden) !== -1) {
            parts[i] = parts[i].replace(m.hidden, "");
            break;
        }
    }
    return parts.join("").trim();
}

function RestoreLink(content, m, token) {
    if (!content.isConnected || content.dataset.gif !== token) return;
    var gif = content.querySelector(".Gif");
    if (gif) gif.remove();
    m.hidden = null;
    DrawText(content.querySelector(".Text"), m);
    RefreshPreviews(m.id);
}

function HideLink(content, m, url) {
    m.hidden = url;
    DrawText(content.querySelector(".Text"), m);
    RefreshPreviews(m.id);
}

function DrawGif(content, m) {
    var old = content.querySelector(".Gif");
    if (old) old.remove();
    var token = String(++GifCount);
    content.dataset.gif = token;
    if (m.hidden) {
        m.hidden = null;
        DrawText(content.querySelector(".Text"), m);
        RefreshPreviews(m.id);
    }

    var gif = FindGif(m.text);
    if (!gif) return;

    function restore() { RestoreLink(content, m, token); }

    HideLink(content, m, gif.url);

    if (!gif.slug) {
        ShowGif(content, gif.url, 0, 0, null, restore);
        return;
    }

    var finish = BeginWait();

    fetch("https://api.klipy.com/api/v1/" + encodeURIComponent(KlipyKey) + "/gifs/items?slugs=" + encodeURIComponent(gif.slug))
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!content.isConnected || content.dataset.gif !== token) return;
            var file = json.data.data[0].file;
            var kinds = ["gif", "webp"];
            var sizes = ["md", "sm", "hd", "xs"];
            var pick = null;
            for (var i = 0; i < kinds.length && !pick; i++) {
                for (var j = 0; j < sizes.length && !pick; j++) {
                    var f = file[sizes[j]] && file[sizes[j]][kinds[i]];
                    if (f && f.url) pick = f;
                }
            }
            var big = null;
            for (var k = 0; k < kinds.length && !big; k++) {
                var h = file.hd && file.hd[kinds[k]];
                if (h && h.url) big = h.url;
            }
            if (pick) ShowGif(content, pick.url, pick.width, pick.height, big, restore);
            else restore();
        })
        .catch(restore)
        .then(finish);
}

var YouTubeLink = /(?<![\w/.-])(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])([^\s<]*)/gi;

function YouTubeStart(rest) {
    var match = rest.match(/[?&#]t(?:ime_continue)?=([\dhms]+)/i);
    if (!match) return 0;
    var value = match[1];
    if (/^\d+$/.test(value)) return Number(value);
    var parts = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    if (!parts) return 0;
    return (Number(parts[1]) || 0) * 3600 + (Number(parts[2]) || 0) * 60 + (Number(parts[3]) || 0);
}

function ShowYouTube(content, id, start) {
    var wrap = document.createElement("div");
    wrap.className = "Embed";
    wrap.dataset.key = id + ":" + start;

    var frame = document.createElement("iframe");
    frame.setAttribute("aria-label", "YouTube video player");
    frame.loading = "eager";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allowFullscreen = true;
    TrackMedia(frame);
    frame.src = "https://www.youtube.com/embed/" + id + (start ? "?start=" + start : "");

    wrap.appendChild(frame);
    AddMedia(content, wrap);
}

function DrawYouTube(content, m) {
    var text = m.text.replace(/\|\|.*?\|\|/g, "");
    var seen = Object.create(null);
    var wanted = [];
    var match;
    YouTubeLink.lastIndex = 0;
    while ((match = YouTubeLink.exec(text)) !== null) {
        if (seen[match[1]]) continue;
        seen[match[1]] = true;
        wanted.push({ id: match[1], start: YouTubeStart(match[2] || "") });
    }

    var state = Object.create(null);
    wanted.forEach(function (w) { state[w.id + ":" + w.start] = "new"; });

    content.querySelectorAll(".Embed").forEach(function (old) {
        if (state[old.dataset.key] === "new") state[old.dataset.key] = "have";
        else old.remove();
    });

    wanted.forEach(function (w) {
        if (state[w.id + ":" + w.start] === "new") ShowYouTube(content, w.id, w.start);
    });
}

function DrawText(el, m) {
    el.textContent = "";
    var shown = ShownText(m);
    el.classList.toggle("Jumbo", !!shown && IsEmojiOnly(ReplaceShortcodes(shown)));
    if (shown) WriteText(el, shown);

    if (m.edited) {
        var label = document.createElement("span");
        label.className = "Edited";
        label.textContent = "(edited)";
        var line = el.lastChild || el.appendChild(document.createElement("div"));
        (line.querySelector(".Bullet") || line).appendChild(label);
    }
}

function FormatTime(created) {
    var date = new Date(created);
    var now = new Date();
    var time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    if (date.toDateString() === now.toDateString()) return time;

    var yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday at " + time;

    var options = { month: "short", day: "numeric" };
    if (date.getFullYear() !== now.getFullYear()) options.year = "numeric";
    return date.toLocaleDateString("en-US", options) + ", " + time;
}

function RefreshTimes() {
    Page.querySelectorAll(".Item").forEach(function (item) {
        var m = ById[item.dataset.id];
        if (m) item.querySelector(".Time").textContent = FormatTime(m.created);
    });
}

function ComesBefore(first, second) {
    if (first.created !== second.created) return first.created < second.created;
    return first.id < second.id;
}

function DayLabel(item) {
    return new Date(ById[item.dataset.id].created).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function SyncDateLines() {
    // Take the "New" line out so it doesn't get treated as a date line.
    var newLine = Page.querySelector(".NewLine");
    if (newLine) newLine.remove();

    var previousDay = null;
    var el = Page.firstElementChild;

    while (el) {
        var next = el.nextElementSibling;

        if (el.classList.contains("DateLine")) {
            if (!next || !next.classList.contains("Item") || DayLabel(next) === previousDay || el.textContent !== DayLabel(next)) {
                el.remove();
            }
        } else {
            var day = DayLabel(el);
            if (day !== previousDay) {
                var above = el.previousElementSibling;
                if (!above || !above.classList.contains("DateLine")) {
                    var line = document.createElement("div");
                    line.className = new Date(ById[el.dataset.id].created).toDateString() === new Date().toDateString() ? "DateLine Today" : "DateLine";
                    line.textContent = day;
                    Page.insertBefore(line, el);
                }
                previousDay = day;
            }
        }

        el = next;
    }

    PlaceNewLine();
}

function PlaceItem(item, m) {
    var before = null;
    var el = Page.lastElementChild;

    while (el) {
        if (el !== item && el.classList.contains("Item")) {
            if (ComesBefore(ById[el.dataset.id], m)) break;
            before = el;
        }
        el = el.previousElementSibling;
    }

    if (item.parentNode !== Page || item.nextElementSibling !== before) Page.insertBefore(item, before);
    SyncDateLines();
}

function AddMessage(m, deferred) {
    var user = GetUser(m.uid);
    var item = document.createElement("div");
    item.className = deferred ? "Item Deferred" : "Item";
    item.id = "m" + m.id;
    item.dataset.id = m.id;
    item.dataset.uid = m.uid;
    item.tabIndex = 0;
    item.classList.toggle("Sending", m.pending);

    if (m.replyTo) {
        item.classList.add("HasReply");

        var reply = document.createElement("div");
        reply.dataset.target = m.replyTo;
        DrawPreview(reply, m.replyTo);

        item.appendChild(reply);

        var connector = document.createElement("div");
        connector.className = "Connector";
        item.appendChild(connector);
    }

    var main = document.createElement("div");
    main.className = "Message Main";
    main.appendChild(Avatar(user, m.uid));

    var content = document.createElement("div");
    content.className = "Content";

    var name = document.createElement("div");
    name.className = "DisplayName";
    var nameText = document.createElement("span");
    nameText.className = "Name";
    nameText.dataset.user = m.uid;
    name.appendChild(nameText);
    SetAuthor(name, user);
    var time = document.createElement("span");
    time.className = "Time";
    time.textContent = FormatTime(m.created);
    name.appendChild(time);

    var text = document.createElement("div");
    text.className = "Text";
    DrawText(text, m);

    content.appendChild(name);
    content.appendChild(text);

    m.images.forEach(function (url) {
        var photo = document.createElement("img");
        photo.className = "Photo";
        photo.draggable = false;
        photo.onerror = function () { photo.remove(); };
        TrackMedia(photo);
        photo.src = url;
        photo.alt = "";
        content.appendChild(photo);
    });

    main.appendChild(content);
    item.appendChild(main);

    MarkMention(item, m.replyTo);

    var photos = content.querySelectorAll(".Photo");
    if (photos.length > 1) {
        var grid = Make("div", "Photos", "");
        content.insertBefore(grid, photos[0]);
        photos.forEach(function (photo) { grid.appendChild(photo); });
    }

    PlaceItem(item, m);
    FitSnippet(item.querySelector(".ReplySnippet"));
    DrawGif(content, m);
    DrawYouTube(content, m);
}

function UpsertMessage(m, deferred) {
    var old = ById[m.id];
    delete Parents[m.id];
    StopParentListener(m.id);
    EnsureProfileListener(m.uid);

    if (!old) {
        ById[m.id] = m;
        AddMessage(m, deferred);
        RefreshPreviews(m.id);
        if (ReplyingTo === m.id) DrawBar();
        return;
    }

    var textChanged = old.text !== m.text;
    var editedChanged = old.edited !== m.edited;
    var timeChanged = old.created !== m.created;
    m.hidden = old.hidden;
    Object.assign(old, m);

    var item = GetItem(old.id);
    item.classList.toggle("Sending", old.pending);

    if (timeChanged) {
        item.querySelector(".Time").textContent = FormatTime(old.created);
        PlaceItem(item, old);
    }

    if (textChanged) {
        DrawText(item.querySelector(".Text"), old);
        RefreshPreviews(old.id);
        DrawGif(item.querySelector(".Content"), old);
        DrawYouTube(item.querySelector(".Content"), old);
        SyncEdit(old);
    } else if (editedChanged) {
        DrawText(item.querySelector(".Text"), old);
    }
}

function MessageGone(id) {
    Parents[id] = null;
    StopParentListener(id);

    if (MenuItem && MenuItem.dataset.id === id) CloseMenu();
    if (Editing && Editing.id === id) {
        StopEdit();
        ShowNotice("The Message You Were Editing Was Deleted.");
    }
    if (ReplyingTo === id) SetReply(null);
    RefreshPreviews(id);
}

function RemoveMessage(id, deleted) {
    var item = GetItem(id);
    if (MenuItem && MenuItem === item) CloseMenu();
    if (item && id === UnreadId) {
        var below = item.nextElementSibling;
        while (below && !below.classList.contains("Item")) below = below.nextElementSibling;
        UnreadId = below ? below.dataset.id : null;
    }
    if (item) item.remove();
    delete ById[id];
    SyncDateLines();

    if (deleted) {
        MessageGone(id);
        return;
    }

    if (ReplyingTo === id || (Editing && Editing.id === id)) WatchParent(id);
    RefreshPreviews(id);
}

var Anchor = null;
var LastScrollTop = 0;

function IsAtBottom() {
    return Scroller.scrollHeight - Scroller.scrollTop - Scroller.clientHeight <= 2;
}

function ScrollToBottom() {
    JumpLock = null;
    Stuck = true;
    Anchor = null;
    Scroller.scrollTo({ top: Scroller.scrollHeight, behavior: "instant" });
    LastScrollTop = Scroller.scrollTop;
    SyncJump();
}

function KeepBottom(change) {
    var atBottom = IsAtBottom();
    change();
    if (atBottom) ScrollToBottom();
}

function SaveAnchor() {
    Anchor = null;
    if (Stuck) return;

    var edge = Scroller.getBoundingClientRect().top;
    for (var el = Page.firstElementChild; el; el = el.nextElementSibling) {
        if (!el.classList.contains("Item")) continue;
        var rect = el.getBoundingClientRect();
        if (rect.bottom > edge) {
            Anchor = { el: el, top: rect.top };
            return;
        }
    }
}

function KeepPlace(change) {
    if (Stuck && Menu.hidden) {
        change();
        ScrollToBottom();
        return;
    }

    var edge = Scroller.getBoundingClientRect().top;
    var anchors = Array.prototype.filter.call(Page.children, function (el) {
        return el.classList.contains("Item") && el.getBoundingClientRect().bottom > edge;
    }).slice(0, 5);
    var tops = anchors.map(function (el) { return el.getBoundingClientRect().top; });

    change();

    for (var i = 0; i < anchors.length; i++) {
        if (!anchors[i].isConnected) continue;
        var moved = anchors[i].getBoundingClientRect().top - tops[i];
        if (Math.abs(moved) >= 1) Scroller.scrollBy({ top: moved, behavior: "instant" });
        break;
    }

    SaveAnchor();
}

if ("ResizeObserver" in window) {
    var SizeWatcher = new ResizeObserver(function () {
        if (ChatContainer.hidden) return;

        if (JumpLock && JumpLock.el.isConnected) {
            CenterOn(JumpLock.el);
            return;
        }

        if (Stuck && Menu.hidden) {
            ScrollToBottom();
            return;
        }

        if (Anchor && Anchor.el.isConnected) {
            var moved = Anchor.el.getBoundingClientRect().top - Anchor.top;
            if (Math.abs(moved) >= 1) Scroller.scrollBy({ top: moved, behavior: "instant" });
        }
    });
    SizeWatcher.observe(Page);
    SizeWatcher.observe(Scroller);
}

var NoticeTimer;

function ShowNotice(text) {
    clearTimeout(NoticeTimer);
    KeepBottom(function () {
        Notice.textContent = text;
        Notice.hidden = false;
    });
    NoticeTimer = setTimeout(HideNotice, 6000);
}

function HideNotice() {
    clearTimeout(NoticeTimer);
    if (Notice.hidden) return;
    KeepBottom(function () { Notice.hidden = true; });
}

function GetErrorCode(error) {
    return error.code || error.message;
}

function SyncMirrorScroll() {
    var inner = InputMirror.firstChild;
    if (inner) inner.style.transform = "translateY(" + (-Input.scrollTop) + "px)";
}

function DrawMirror() {
    if (NativeEmoji) return;
    var inner = document.createElement("div");
    inner.className = "InputMirrorText";
    AppendText(inner, Input.value, true);
    inner.appendChild(document.createTextNode("\u200b"));
    InputMirror.textContent = "";
    InputMirror.appendChild(inner);
    SyncMirrorScroll();
}

function MeasureEmoji() {
    var probe = document.createElement("span");
    probe.textContent = "\u{1F600}";
    probe.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;";
    probe.style.font = getComputedStyle(Input).font;
    document.body.appendChild(probe);
    var width = probe.getBoundingClientRect().width;
    probe.remove();
    if (width) InputMirror.style.setProperty("--EmojiAdvance", width + "px");
}

function SyncSend() {
    var button = document.getElementById("Send");
    var empty = !Input.value.trim() && !PendingImages.length;
    button.classList.toggle("Empty", empty);
    button.tabIndex = empty ? -1 : 0;
    button.setAttribute("aria-disabled", String(empty));
}

function ResizeInput() {
    SyncSend();
    KeepBottom(function () {
        Input.style.height = "auto";
        if (Input.scrollHeight) Input.style.height = Input.scrollHeight + "px";
    });
    DrawMirror();
}

if (!NativeEmoji) {
    InputWrap.classList.add("Mirrored");
    MeasureEmoji();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(MeasureEmoji);
    Input.addEventListener("scroll", SyncMirrorScroll, { passive: true });
}

function SyncAttach() {
    AttachButton.disabled = Input.disabled || !!Editing;
    AttachButton.classList.toggle("Empty", PendingImages.length >= 4);
}

function DrawBar() {
    SyncAttach();
    KeepBottom(function () {
        var target = ReplyingTo === null ? null : Find(ReplyingTo);
        ReplyBar.hidden = ReplyingTo === null && !Editing;
        document.querySelectorAll(".Item.Replying").forEach(function (el) { el.classList.remove("Replying"); });
        var marked = Editing ? Editing.id : ReplyingTo;
        if (marked !== null && GetItem(marked)) GetItem(marked).classList.add("Replying");
        document.getElementById("BarText").textContent = Editing ? "Editing message" : "Replying to";
        document.getElementById("BarName").textContent =
            !Editing && target ? GetUser(target.uid).name : "";
    });
}

function DrawPending() {
    SyncSend();
    SyncAttach();
    KeepBottom(function () {
        PendingBar.textContent = "";
        PendingBar.hidden = !PendingImages.length;
        PendingImages.forEach(function (data) {
            var tile = Make("button", "PendingTile", "", PendingBar);
            tile.type = "button";
            tile.setAttribute("aria-label", "Remove image");
            Make("img", "", "", tile).src = data;
            tile.onclick = function () {
                PendingImages.splice(PendingImages.indexOf(data), 1);
                DrawPending();
                FocusInput();
            };
        });
    });
}

function ClearPending() {
    ImageBatch++;
    PreparingImage = 0;
    PendingImages = [];
    DrawPending();
}

function FirstImage(list) {
    return Array.prototype.find.call(list || [], function (file) { return /^image\//.test(file.type); });
}

function CompressImage(file) {
    return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var image = new Image();

        image.onload = function () {
            URL.revokeObjectURL(url);
            var canvas = document.createElement("canvas");
            var context = canvas.getContext("2d");

            for (var side = 1280; side >= 320; side = Math.round(side * 0.75)) {
                var scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
                canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                context.fillStyle = "#000000";
                context.fillRect(0, 0, canvas.width, canvas.height);
                context.imageSmoothingQuality = "high";
                context.drawImage(image, 0, 0, canvas.width, canvas.height);

                for (var quality = 0.85; quality >= 0.5; quality -= 0.15) {
                    var data = canvas.toDataURL("image/jpeg", quality);
                    if (data.length <= ImageLengthLimit) {
                        resolve(data);
                        return;
                    }
                }
            }
            reject(new Error("ImageTooLarge"));
        };

        image.onerror = function () {
            URL.revokeObjectURL(url);
            reject(new Error("ImageUnreadable"));
        };

        image.src = url;
    });
}


function SetPending(files) {
    if (!CurrentUser || Input.disabled || Editing || ChatContainer.hidden) return;
    var images = Array.from(files || []).filter(function (f) { return /^image\//.test(f.type); });
    var room = Math.max(0, 4 - PendingImages.length - PreparingImage);
    if (images.length > room) ShowNotice("You Can Attach Up To 4 Images.");
    var batch = ImageBatch;

    images.slice(0, room).forEach(function (file) {
        PreparingImage++;
        CompressImage(file).then(function (data) {
            if (batch !== ImageBatch) return;
            PreparingImage--;
            PendingImages.push(data);
            DrawPending();
            if (!IsTouchDevice()) FocusInput();
        }, function () {
            if (batch !== ImageBatch) return;
            PreparingImage--;
            ShowNotice("Unable To Use This Image.");
        });
    });
}

function SetInput(value) {
    SetTyping(false);
    SuggestDismissed = "";
    CloseSuggest();
    Input.value = value;
    ResizeInput();
}

function FocusInput() {
    Input.focus({ preventScroll: true });
}

function SetReply(id) {
    if (id !== null && !Find(id)) return;
    if (Editing) StopEdit();
    ReplyingTo = id;
    DrawBar();
}

function StartEdit(id) {
    var m = Find(id);
    if (!m || !CurrentUser || m.uid !== CurrentUser.uid) return;
    if (Editing) StopEdit();
    Editing = { id: id, original: m.text, draft: Input.value, replyTo: ReplyingTo };
    ReplyingTo = null;
    DrawBar();
    SetInput(m.text);
    FocusInput();
    Input.setSelectionRange(Input.value.length, Input.value.length);
}

function StopEdit() {
    var was = Editing;
    Editing = null;
    ReplyingTo = was.replyTo !== null && Parents[was.replyTo] !== null ? was.replyTo : null;
    if (ReplyingTo !== null && !Find(ReplyingTo)) WatchParent(ReplyingTo);
    DrawBar();
    SetInput(was.draft);
}

function SyncEdit(m) {
    if (!Editing || Editing.id !== m.id || m.text === Editing.original) return;
    if (Input.value === Editing.original) SetInput(m.text);
    else ShowNotice("This Message Was Changed Elsewhere. Saving Will Replace That Change.");
    Editing.original = m.text;
}

function CancelBar() {
    if (Editing) StopEdit();
    else SetReply(null);
}

function ReturnText(text, replyTo) {
    function join(current) { return current ? text + "\n" + current : text; }

    if (Editing) {
        Editing.draft = join(Editing.draft);
        return;
    }
    SetInput(join(Input.value));
    if (ReplyingTo === null && replyTo !== null) SetReply(replyTo);
}

function SaveEdit(id, text, previous) {
    var session = ChatSession;

    updateDoc(doc(Db, "Messages", id), { Content: text, UpdatedAt: serverTimestamp() })
        .catch(function (error) {
            if (session !== ChatSession) return;
            ShowNotice("Unable To Edit Message: " + GetErrorCode(error));
            if (!Editing && !Input.value && Find(id)) {
                StartEdit(id);
                if (!Editing) return;
                if (previous !== null) Editing.original = previous;
                SetInput(text);
            }
        });
}

function Send() {
    if (!CurrentUser || Input.disabled) return;

    var text = Input.value.replace(/\u2005(?=[\p{L}\p{N}])/gu, " ").replace(/\u2005/g, "").trim().replace(/(\n>[ \t]*)+$/, "").trim();
    text = ReplaceShortcodes(text);

    if (text.length > MessageLengthLimit) {
        ShowNotice("Messages Cannot Exceed 10,000 Characters.");
        return;
    }

    if (Editing) {
        var id = Editing.id;
        var m = Find(id);
        if (!text && !(m && m.images.length)) {
            DeleteMessage(id);
            return;
        }
        HideNotice();
        var previous = m ? m.text : null;
        StopEdit();
        if (text !== previous) SaveEdit(id, text, previous);
        return;
    }

    if (PreparingImage) {
        ShowNotice("Your Image Is Still Loading.");
        return;
    }

    var images = PendingImages.slice();
    if (!text && !images.length) return;
    ClearDivider();

    HideNotice();

    var session = ChatSession;
    var replyTo = ReplyingTo;

    SetReply(null);
    SetInput("");
    ClearPending();
    PendingJump = null;
    ScrollToBottom();

    addDoc(collection(Db, "Messages"), {
        Uid: CurrentUser.uid,
        Content: text,
        Type: "Text",
        Attachments: images,
        CreatedAt: serverTimestamp(),
        UpdatedAt: null,
        ReplyTo: replyTo
    }).catch(function (error) {
        if (session !== ChatSession) return;
        ShowNotice("Unable To Send Message: " + GetErrorCode(error));
        if (text) ReturnText(text, replyTo);
        if (images.length && !PendingImages.length) {
            PendingImages = images;
            DrawPending();
        }
    });
}

function DeleteMessage(id, skipConfirm) {
    var m = Find(id);
    if (!m || !CurrentUser || m.uid !== CurrentUser.uid) return;
    if (!skipConfirm && !window.confirm("Delete This Message?")) return;

    var session = ChatSession;
    if (Editing && Editing.id === id) StopEdit();
    if (ReplyingTo === id) SetReply(null);

    deleteDoc(doc(Db, "Messages", id))
        .then(function () {
            if (session !== ChatSession) return;
            KeepPlace(function () { RemoveMessage(id, true); });
            UpdateStatus();
        })
        .catch(function (error) {
            if (session !== ChatSession) return;
            ShowNotice("Unable To Delete Message: " + GetErrorCode(error));
        });
}

function CopyText(text) {
    function fallback() {
        var box = document.createElement("textarea");
        box.value = text;
        box.style.position = "fixed";
        box.style.opacity = "0";
        document.body.appendChild(box);
        box.select();
        document.execCommand("copy");
        box.remove();
    }
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(fallback);
    else fallback();
}

function ContinueQuote() {
    var before = Input.value.slice(0, Input.selectionStart);
    var line = before.slice(before.lastIndexOf("\n") + 1);
    if (!/^> /.test(line)) return false;

    if (!document.execCommand("insertText", false, "\n> ")) {
        Input.setRangeText("\n> ", Input.selectionStart, Input.selectionEnd, "end");
        ResizeInput();
    }
    return true;
}

var EmojiNames = Object.keys(EmojiShortcodes);
var SuggestMatches = [];
var SuggestIndex = 0;
var SuggestStart = -1;
var SuggestQuery = "";
var SuggestLimit = 8;
var SuggestDismissed = "";

function FindEmojiMatches(query) {
    var exact = [];
    var starts = [];
    var contains = [];

    EmojiNames.forEach(function (name) {
        if (name === query) exact.push(name);
        else if (name.indexOf(query) === 0) starts.push(name);
        else if (name.indexOf(query) !== -1) contains.push(name);
    });

    starts.sort(function (a, b) { return a.length - b.length; });
    return exact.concat(starts, contains).slice(0, SuggestLimit);
}

function CloseSuggest() {
    if (EmojiSuggest.hidden && SuggestStart === -1) return;
    SuggestStart = -1;
    SuggestQuery = "";
    SuggestMatches = [];
    EmojiSuggest.hidden = true;
    EmojiSuggest.textContent = "";
}

function MarkSuggest(reveal) {
    Array.prototype.forEach.call(EmojiSuggest.children, function (option, i) {
        option.classList.toggle("Selected", i === SuggestIndex);
        option.setAttribute("aria-selected", i === SuggestIndex ? "true" : "false");
    });

    var current = EmojiSuggest.children[SuggestIndex];
    if (!current || !reveal) return;

    var bottom = current.offsetTop + current.offsetHeight;
    if (current.offsetTop < EmojiSuggest.scrollTop) {
        EmojiSuggest.scrollTop = current.offsetTop;
    } else if (bottom > EmojiSuggest.scrollTop + EmojiSuggest.clientHeight) {
        EmojiSuggest.scrollTop = bottom - EmojiSuggest.clientHeight;
    }
}

function DrawSuggest() {
    EmojiSuggest.textContent = "";

    SuggestMatches.forEach(function (name, i) {
        var option = document.createElement("button");
        option.type = "button";
        option.className = "EmojiOption";
        option.tabIndex = -1;
        option.setAttribute("role", "option");

        var icon = document.createElement("span");
        icon.className = "EmojiOptionIcon";
        AppendText(icon, EmojiShortcodes[name], true);
        option.appendChild(icon);

        var label = document.createElement("span");
        label.className = "EmojiOptionName";
        label.textContent = ":" + name + ":";
        option.appendChild(label);

        option.addEventListener("mousedown", function (e) { e.preventDefault(); });
        option.addEventListener("mousemove", function () {
            if (SuggestIndex === i) return;
            SuggestIndex = i;
            MarkSuggest(false);
        });
        option.addEventListener("click", function () {
            SuggestIndex = i;
            ChooseSuggest();
        });

        EmojiSuggest.appendChild(option);
    });

    EmojiSuggest.hidden = false;
    EmojiSuggest.scrollTop = 0;
    MarkSuggest(false);
}

function UpdateSuggest() {
    if (Input.disabled || document.activeElement !== Input || Input.selectionStart !== Input.selectionEnd) {
        CloseSuggest();
        return;
    }

    var caret = Input.selectionStart;
    var match = Input.value.slice(0, caret).match(/(^|\s):([a-z0-9_+-]{2,})$/i);

    if (!match) {
        SuggestDismissed = "";
        CloseSuggest();
        return;
    }

    var query = match[2].toLowerCase();
    var start = caret - match[2].length - 1;

    if (SuggestDismissed === start + ":" + query) return;

    if (query === SuggestQuery && start === SuggestStart && !EmojiSuggest.hidden) return;

    var matches = FindEmojiMatches(query);

    if (!matches.length) {
        CloseSuggest();
        return;
    }

    SuggestStart = start;
    SuggestQuery = query;
    SuggestMatches = matches;
    SuggestIndex = 0;
    DrawSuggest();
}

function ChooseSuggest() {
    var name = SuggestMatches[SuggestIndex];
    if (!name || SuggestStart < 0) return;

    var start = SuggestStart;
    var end = Input.selectionStart;
    var insert = EmojiShortcodes[name];

    CloseSuggest();
    Input.setSelectionRange(start, end);

    if (!document.execCommand("insertText", false, insert)) {
        Input.setRangeText(insert, start, end, "end");
        ResizeInput();
    }

    if (document.activeElement !== Input) FocusInput();
}

var MenuItem = null;

Menu.addEventListener("wheel", function (event) {
    event.stopPropagation();
}, { passive: true });

Menu.addEventListener("touchmove", function (event) {
    event.stopPropagation();
}, { passive: true });

var MenuShade = Make("div", "MenuShade", "", document.body);
MenuShade.addEventListener("click", function () { CloseMenu(); });
MenuShade.addEventListener("wheel", function (e) { e.preventDefault(); }, { passive: false });
MenuShade.addEventListener("contextmenu", function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (!Press || !Press.opened) CloseMenu();
});

function CloseMenu() {
    document.documentElement.classList.remove("MenuActive");
    Menu.hidden = true;
    if (MenuItem) MenuItem.classList.remove("MenuOpen");
    MenuItem = null;
}

function MenuButton(icon, label, run, danger) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "MenuItem" + (danger ? " Danger" : "");
    var iconElement = document.createElement("span");
    iconElement.className = "MenuIcon";
    iconElement.innerHTML = Icon(icon);
    b.appendChild(iconElement);
    var span = document.createElement("span");
    span.className = "MenuLabel";
    span.textContent = label;
    b.appendChild(span);
    b.addEventListener("click", function (e) {
        CloseMenu();
        run(e);
    });
    return b;
}

function BuildMenu(m) {
    Menu.textContent = "";
    var id = m.id;
    var mine = CurrentUser && m.uid === CurrentUser.uid;
    var groups = [];

    var respond = [MenuButton("reply", "Reply", function () { SetReply(id); FocusInput(); })];
    if (mine) respond.push(MenuButton("pencil", "Edit Message", function () { StartEdit(id); }));
    groups.push(respond);

    var share = [];
    if (m.text) share.push(MenuButton("copy", "Copy Text", function () { if (Find(id)) CopyText(Find(id).text); }));
    if (share.length) groups.push(share);

    if (mine) groups.push([MenuButton("trash", "Delete Message", function (e) { DeleteMessage(id, e.shiftKey); }, true)]);

    groups.forEach(function (group, i) {
        if (i) {
            var sep = document.createElement("div");
            sep.className = "MenuSep";
            Menu.appendChild(sep);
        }
        group.forEach(function (button) { Menu.appendChild(button); });
    });
}

function OpenMenu(item, x, y) {
    CloseMenu();
    var m = ById[item.dataset.id];
    if (!m) return;
    MenuItem = item;
    item.classList.add("MenuOpen");
    document.documentElement.classList.add("MenuActive");
    var selection = window.getSelection();
    if (selection) selection.removeAllRanges();
    BuildMenu(m);
    Menu.hidden = false;

    var margin = 8;
    var width = Menu.offsetWidth;
    var height = Menu.offsetHeight;
    var viewportWidth = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    var viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    var left = x + width > viewportWidth - margin ? x - width : x;
    var top = y + height > viewportHeight - margin ? y - height : y;

    Menu.style.left = Math.max(margin, Math.min(left, viewportWidth - width - margin)) + "px";
    Menu.style.top = Math.max(margin, Math.min(top, viewportHeight - height - margin)) + "px";
}

document.addEventListener("contextmenu", function (e) {
    if (Menu.contains(e.target)) {
        e.preventDefault();
        return;
    }
    CloseMenu();

    var item = e.target.closest(".Item");
    if (!item) return;
    e.preventDefault();
    OpenMenu(item, e.clientX, e.clientY);

    if (Press) {
        clearTimeout(PressTimer);
        Press.opened = true;
    }
});

var PressTimer;
var Press = null;
var LongPressMs = 450;
var SwipeAt = 56;
var SwipeMax = 72;

function Buzz() {
    if (navigator.vibrate) navigator.vibrate(10);
}

function ResetSwipe(item) {
    item.style.transition = "transform 150ms ease";
    item.style.transform = "";
    setTimeout(function () { item.style.transition = ""; }, 170);
}

function CancelPress() {
    clearTimeout(PressTimer);
    if (Press && Press.swiping) ResetSwipe(Press.item);
    Press = null;
}

document.addEventListener("touchstart", function (e) {
    CancelPress();
    PendingJump = null;
    if (e.touches.length !== 1) return;

    var item = e.target.closest(".Item");
    if (!item) return;

    var t = e.touches[0];
    Press = { item: item, x: t.clientX, y: t.clientY, dx: 0, swiping: false, opened: false, buzzed: false };
    PressTimer = setTimeout(function () {
        if (!Press || Press.swiping || !Press.item.isConnected) return;
        Press.opened = true;
        OpenMenu(item, Press.x, Press.y);
        Buzz();
    }, LongPressMs);
}, { passive: true });

document.addEventListener("touchmove", function (e) {
    if (!Press || Press.opened) return;
    var t = e.touches[0];
    var dx = t.clientX - Press.x;
    var dy = t.clientY - Press.y;

    if (IsKeyboardOpen()) {
        if (Math.abs(dx) > 10 || Math.abs(dy) > 10) CancelPress();
        return;
    }

    if (!Press.swiping) {
        if (Math.abs(dx) > 10 || Math.abs(dy) > 10) clearTimeout(PressTimer);
        if (dx > 10 && dx > Math.abs(dy) * 1.5) Press.swiping = true;
        else return;
    }

    Press.dx = dx;
    Press.item.style.transform = "translateX(" + Math.min(Math.max(dx, 0), SwipeMax) + "px)";
    if (dx >= SwipeAt && !Press.buzzed) {
        Press.buzzed = true;
        Buzz();
    }
}, { passive: true });

document.addEventListener("touchend", function (e) {
    var p = Press;
    if (p && (p.opened || p.swiping) && e.cancelable) e.preventDefault();
    CancelPress();

    if (p && p.swiping && p.dx >= SwipeAt && p.item.isConnected) {
        SetReply(p.item.dataset.id);
        FocusInput();
    }
});

document.addEventListener("touchcancel", CancelPress);

var TouchY = 0;

document.addEventListener("touchstart", function (e) {
    if (e.touches.length === 1) TouchY = e.touches[0].clientY;
}, { passive: true, capture: true });

document.addEventListener("touchmove", function (e) {
    if (!e.cancelable) return;
    if (IsKeyboardOpen() && !(e.target.closest && e.target.closest(".EmojiSuggest"))) {
        e.preventDefault();
        return;
    }
    if (e.touches.length !== 1) return;

    var y = e.touches[0].clientY;
    var dy = y - TouchY;
    TouchY = y;

    if (!e.target.closest) return;
    if (e.target.closest(".AvatarCropViewport, input[type=range]")) return;

    var box = e.target.closest(".Scroller, .Menu, .EmojiSuggest, .Input, .PopupCard, .AuthContainer, .AvatarCropModal");
    if (!box) {
        e.preventDefault();
        return;
    }

    var max = box.scrollHeight - box.clientHeight;
    if (max <= 1 || (dy > 0 && box.scrollTop <= 0) || (dy < 0 && box.scrollTop >= max - 1)) {
        e.preventDefault();
    }
}, { passive: false, capture: true });

window.addEventListener("scroll", function () {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
}, { passive: true });

var Lightbox = document.createElement("div");
Lightbox.className = "Lightbox";
Lightbox.hidden = true;
document.body.appendChild(Lightbox);

var Zoom = { scale: 1, x: 0, y: 0 };
var ZoomPointers = new Map();
var ZoomMoved = false;
var ZoomTravel = 0;

function ResetZoom() {
    Zoom = { scale: 1, x: 0, y: 0 };
    ZoomPointers.clear();
    ZoomMoved = false;
}

function ZoomTo(clientX, clientY, scale) {
    scale = Math.max(1, Math.min(4, scale));
    var ratio = scale / Zoom.scale;
    var x = clientX - Lightbox.clientWidth / 2;
    var y = clientY - Lightbox.clientHeight / 2;
    Zoom.x = x - (x - Zoom.x) * ratio;
    Zoom.y = y - (y - Zoom.y) * ratio;
    Zoom.scale = scale;
}

function ApplyZoom(animate) {
    var big = Lightbox.firstChild;
    if (!big) return;
    var maxX = Math.max(0, (big.offsetWidth * Zoom.scale - Lightbox.clientWidth) / 2);
    var maxY = Math.max(0, (big.offsetHeight * Zoom.scale - Lightbox.clientHeight) / 2);
    Zoom.x = Math.max(-maxX, Math.min(maxX, Zoom.x));
    Zoom.y = Math.max(-maxY, Math.min(maxY, Zoom.y));
    big.style.transition = animate ? "" : "none";
    big.style.transform = "translate(" + Zoom.x + "px, " + Zoom.y + "px) scale(" + Zoom.scale + ")";
    big.classList.toggle("Zoomed", Zoom.scale > 1);
}

function PinchState() {
    var points = Array.from(ZoomPointers.values());
    var a = points[0];
    var b = points[1] || a;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) };
}

function OpenLightbox(source) {
    var url = source.dataset.full || source.currentSrc || source.src;

    var big;
    if (/\.(mp4|webm)$/i.test(url.split("?")[0])) {
        big = document.createElement("video");
        big.autoplay = true;
        big.loop = true;
        big.muted = true;
        big.setAttribute("playsinline", "");
    } else {
        big = document.createElement("img");
        big.alt = "";
    }
    big.src = url;
    big.draggable = false;

    ResetZoom();

    Lightbox.textContent = "";
    Lightbox.appendChild(big);
    Lightbox.hidden = false;
    CloseMenu();
}

function CloseLightbox() {
    Lightbox.hidden = true;
    Lightbox.textContent = "";
}

function IsMessageId(value) {
    return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function ReadMessage(snapshot) {
    var data = snapshot.data({ serverTimestamps: "estimate" });
    var attachments = Array.isArray(data.Attachments) ? data.Attachments : [];

    return {
        id: snapshot.id,
        uid: typeof data.Uid === "string" ? data.Uid : "",
        text: typeof data.Content === "string" ? data.Content : "",
        replyTo: IsMessageId(data.ReplyTo) ? data.ReplyTo : null,
        created: data.CreatedAt && data.CreatedAt.toMillis ? data.CreatedAt.toMillis() : Date.now(),
        edited: !!data.UpdatedAt,
        images: attachments.filter(function (url) {
            return typeof url === "string" && /^(https:\/\/|data:image\/jpeg;base64,)/i.test(url);
        }).slice(0, 4),
        pending: snapshot.metadata.hasPendingWrites,
        hidden: null
    };
}

function StopParentListener(id) {
    var unsubscribe = ParentListeners.get(id);
    if (!unsubscribe) return;
    ParentListeners.delete(id);
    unsubscribe();
}

function WatchParent(id) {
    if (ById[id] || Parents[id] === null || ParentListeners.has(id) || !CurrentUser) return;

    var session = ChatSession;

    ParentListeners.set(id, onSnapshot(
        doc(Db, "Messages", id),
        { includeMetadataChanges: true },
        function (snapshot) {
            if (session !== ChatSession || ById[id]) return;

            KeepPlace(function () {
                if (!snapshot.exists()) {
                    if (!snapshot.metadata.fromCache) MessageGone(id);
                    return;
                }

                var old = Parents[id];
                var m = ReadMessage(snapshot);
                var gif = FindGif(m.text);
                m.hidden = gif ? gif.url : null;
                Parents[id] = m;
                EnsureProfileListener(m.uid);
                RefreshPreviews(id);
                if (ReplyingTo === id) DrawBar();
                if (old && old.text !== m.text) SyncEdit(m);
            });
        },
        function () {
            if (session !== ChatSession) return;
            StopParentListener(id);
        }
    ));
}

function UpdateStatus() {
    var text = LoadError;
    if (!text && LatestLoaded && !Page.childElementCount) {
        text = "No Messages Yet. Start The Conversation.";
    }
    ChatStatus.textContent = text;
    ChatStatus.hidden = !text;
}

function ListenToPage(page) {
    var session = ChatSession;
    var parts = [collection(Db, "Messages"), orderBy("CreatedAt", "desc"), limit(MessagePageSize)];

    var unsubscribe = onSnapshot(
        query.apply(null, parts),
        { includeMetadataChanges: true },
        function (snapshot) {
            if (session !== ChatSession || page.stop !== unsubscribe) return;

            LoadError = "";
            KeepPlace(function () {
                snapshot.docChanges({ includeMetadataChanges: true }).reverse().forEach(function (change) {
                    if (change.type === "removed") {
                        getDoc(change.doc.ref).then(function (current) {
                            if (session === ChatSession && !current.exists()) {
                                RemoveMessage(change.doc.id, true);
                            }
                        }).catch(function () {});
                    } else {
                        var isNew = LatestLoaded && !ById[change.doc.id];
                        UpsertMessage(ReadMessage(change.doc), false);
                        if (isNew) NoteArrival(change.doc.id);
                    }
                });
            });

            if (!snapshot.metadata.fromCache) SettlePage(page, snapshot.docs);
            UpdateStatus();
        },
        function (error) {
            if (session !== ChatSession) return;
            LoadError = "Unable To Load Messages: " + GetErrorCode(error);
            UpdateStatus();
            HideLoading();
        }
    );

    page.stop = unsubscribe;
}

function FinishBoot() {
    if (BootFinishing) return;
    BootFinishing = true;

    var waits = BootWaits || [];
    BootWaits = null;
    var session = ChatSession;
    var timeout = new Promise(function (resolve) { setTimeout(resolve, BootWaitLimit); });

    Promise.race([Promise.all(waits), timeout]).then(function () {
        if (session !== ChatSession) return;
        if (Stuck) ScrollToBottom();
        HideLoading();
    });
}

function SettlePage(page, documents) {
    var committed = documents.filter(function (document) {
        return !document.metadata.hasPendingWrites;
    });

    LatestLoaded = true;
    FinishBoot();

    if (committed.length) {
        OldestSnapshot = committed[committed.length - 1];
        HasMoreMessages = documents.length === MessagePageSize;
    } else {
        HasMoreMessages = false;
    }

    UpdateStatus();

    if (PendingJump) ContinueJump();
}

function WatchPage(after) {
    var page = { after: after, end: null, stop: null };
    MessagePages.push(page);
    ListenToPage(page);
}

function RevealOlder() {
    LoadOlderMessages();
}

function LoadOlderMessages() {
    if (IsLoadingOlder || !HasMoreMessages || !OldestSnapshot || !CurrentUser) return;

    IsLoadingOlder = true;
    var session = ChatSession;
    var cursor = OldestSnapshot;
    var parts = [
        collection(Db, "Messages"),
        orderBy("CreatedAt", "desc"),
        startAfter(cursor),
        limit(MessagePageSize)
    ];

    getDocs(query.apply(null, parts))
        .then(function (snapshot) {
            if (session !== ChatSession) return;

            var documents = snapshot.docs;
            KeepPlace(function () {
                documents.slice().reverse().forEach(function (document) {
                    UpsertMessage(ReadMessage(document), false);
                });
            });

            if (documents.length) OldestSnapshot = documents[documents.length - 1];
            HasMoreMessages = documents.length === MessagePageSize;
            IsLoadingOlder = false;

            if (PendingJump) ContinueJump();
            UpdateStatus();
        })
        .catch(function (error) {
            if (session !== ChatSession) return;
            IsLoadingOlder = false;
            PendingJump = null;
            ShowNotice("Unable To Load Older Messages: " + GetErrorCode(error));
        });
}

function StopChat() {
    ChatSession += 1;
    StopPeople();

    MessagePages.forEach(function (page) { if (page.stop) page.stop(); });
    ParentListeners.forEach(function (unsubscribe) { unsubscribe(); });
    ParentListeners.clear();
    StopProfileListeners();

    CloseMenu();
    CloseLightbox();
    HideNotice();

    MessagePages = [];
    ById = Object.create(null);
    Parents = Object.create(null);
    OldestSnapshot = null;
    HasMoreMessages = false;
    IsLoadingOlder = false;
    LatestLoaded = false;
    LoadError = "";
    PendingJump = null;
    Stuck = true;
    Anchor = null;
    BootWaits = null;
    BootFinishing = false;
    Page.textContent = "";
    UnreadId = null;

    ReplyingTo = null;
    Editing = null;
    ClearPending();
    DrawBar();
    SetInput("");
    UpdateStatus();
}

function StartChat() {
    StopChat();
    BootWaits = [];
    WatchPage(null);
    WatchPeople();
}

function SetChatAvailable(available) {
    ProfileSettingsButton.disabled = !available;
    PeopleButton.disabled = !available;
    Input.disabled = !available;
    SyncAttach();
}

function SetPresenceStatus(status) {
    if (
        !PresenceConnectionRef ||
        !CurrentUser ||
        PresenceUserId !== CurrentUser.uid ||
        CurrentPresenceStatus === status
    ) {
        return;
    }

    CurrentPresenceStatus = status;

    UpdateDatabaseValues(PresenceConnectionRef, {
        Status: status,
        LastChanged: DatabaseServerTimestamp()
    }).catch(function () {
        CurrentPresenceStatus = null;
    });
}

function UpdateLastActive() {
    if (!CurrentUser || !PresenceConnectionRef || PresenceUserId !== CurrentUser.uid) return;

    var now = Date.now();
    if (now - PresenceLastActiveWriteAt < 3000) return;

    PresenceLastActiveWriteAt = now;

    UpdateDatabaseValues(PresenceConnectionRef, {
        LastActive: DatabaseServerTimestamp()
    }).catch(function () {
        PresenceLastActiveWriteAt = 0;
    });
}

function ClearPresenceInactivityTimeout() {
    if (PresenceInactivityTimeout) {
        window.clearTimeout(PresenceInactivityTimeout);
        PresenceInactivityTimeout = null;
    }
}

function SchedulePresenceAway() {
    ClearPresenceInactivityTimeout();

    if (document.hidden || !PresenceConnectionRef) return;

    PresenceInactivityTimeout = window.setTimeout(function () {
        SetPresenceStatus("Away");
        PresenceInactivityTimeout = null;
    }, 60000);
}

function HandleSiteActivity(e) {
    if (!CurrentUser || document.hidden) return;

    if (e && e.type === "pointermove") {
        var now = Date.now();
        if (now - PresenceLastPointerMoveAt < 1500) return;
        PresenceLastPointerMoveAt = now;
    }

    UpdateLastActive();
    SetPresenceStatus("Online");
    SchedulePresenceAway();
}

function HandleVisibilityChange() {
    if (document.hidden) {
        ClearPresenceInactivityTimeout();
        SetPresenceStatus("Away");
        return;
    }

    HandleSiteActivity();
}

var PresenceActivityEvents = ["pointerdown", "pointermove", "keydown", "click", "wheel", "touchstart"];

function AttachPresenceActivityListeners() {
    if (PresenceActivityListenersAttached) return;

    PresenceActivityEvents.forEach(function (type) {
        document.addEventListener(type, HandleSiteActivity, true);
    });
    document.addEventListener("visibilitychange", HandleVisibilityChange);

    PresenceActivityListenersAttached = true;
}

function RemovePresenceActivityListeners() {
    if (!PresenceActivityListenersAttached) return;

    PresenceActivityEvents.forEach(function (type) {
        document.removeEventListener(type, HandleSiteActivity, true);
    });
    document.removeEventListener("visibilitychange", HandleVisibilityChange);

    PresenceActivityListenersAttached = false;
}

function StartPresence(user) {
    if (PresenceUserId === user.uid && PresenceConnectedUnsubscribe) return;

    StopPresence();

    PresenceUserId = user.uid;
    AttachPresenceActivityListeners();

    function isStale() {
        return PresenceUserId !== user.uid || !CurrentUser || CurrentUser.uid !== user.uid;
    }

    PresenceConnectedUnsubscribe = OnDatabaseValue(
        DatabaseRef(RealtimeDb, ".info/connected"),
        function (snapshot) {
            if (snapshot.val() !== true) {
                PresenceConnectionRef = null;
                CurrentPresenceStatus = null;
                ClearPresenceInactivityTimeout();
                return;
            }

            if (PresenceConnectionRef || isStale()) return;

            var connection = DatabasePush(DatabaseRef(RealtimeDb, "Presence/" + user.uid));
            PresenceConnectionRef = connection;

            var initial = document.hidden ? "Away" : "Online";

            onDisconnect(connection).remove()
                .then(function () {
                    if (isStale() || PresenceConnectionRef !== connection) {
                        return RemoveDatabaseValue(connection).catch(function () {});
                    }

                    return SetDatabaseValue(connection, {
                        Status: initial,
                        LastActive: DatabaseServerTimestamp(),
                        LastChanged: DatabaseServerTimestamp()
                    }).then(function () {
                        PresenceLastActiveWriteAt = Date.now();
                        CurrentPresenceStatus = initial;
                        if (initial === "Online") SchedulePresenceAway();
                    });
                })
                .catch(function () {
                    if (PresenceConnectionRef === connection) {
                        PresenceConnectionRef = null;
                        CurrentPresenceStatus = null;
                    }
                });
        }
    );

    if (!document.hidden) SchedulePresenceAway();
}

function StopPresence() {
    if (PresenceConnectedUnsubscribe) {
        PresenceConnectedUnsubscribe();
        PresenceConnectedUnsubscribe = null;
    }

    ClearPresenceInactivityTimeout();
    RemovePresenceActivityListeners();

    var previous = PresenceConnectionRef;

    PresenceConnectionRef = null;
    PresenceUserId = null;
    CurrentPresenceStatus = null;
    PresenceLastActiveWriteAt = 0;
    PresenceLastPointerMoveAt = 0;

    if (previous) {
        RemoveDatabaseValue(previous).catch(function () {});
    }
}

function SetAvatarPreview(url) {
    ProfileAvatarPreview.onerror = function () {
        ProfileAvatarPreview.hidden = true;
        ProfileAvatarPreview.removeAttribute("src");
    };

    if (url) {
        ProfileAvatarPreview.src = url;
        ProfileAvatarPreview.hidden = false;
    } else {
        ProfileAvatarPreview.hidden = true;
        ProfileAvatarPreview.removeAttribute("src");
    }
}

function RevokeCropImageUrl() {
    if (CropImageUrl) {
        URL.revokeObjectURL(CropImageUrl);
        CropImageUrl = null;
    }
}

function GetCropScale() {
    return (CropSize / Math.min(CropImage.naturalWidth, CropImage.naturalHeight)) * CropZoom;
}

function ClampCropPosition() {
    var scale = GetCropScale();
    var sideways = CropRotation % 180 !== 0;
    var width = (sideways ? CropImage.naturalHeight : CropImage.naturalWidth) * scale;
    var height = (sideways ? CropImage.naturalWidth : CropImage.naturalHeight) * scale;
    var limitX = Math.max(0, (width - CropSize) / 2);
    var limitY = Math.max(0, (height - CropSize) / 2);

    CropOffsetX = Math.min(limitX, Math.max(-limitX, CropOffsetX));
    CropOffsetY = Math.min(limitY, Math.max(-limitY, CropOffsetY));
}

function RenderCropImage() {
    if (!CropImage) return;

    var size = AvatarCropMask.offsetWidth;
    if (!size) return;

    if (CropSize) {
        CropOffsetX *= size / CropSize;
        CropOffsetY *= size / CropSize;
    }

    CropSize = size;
    ClampCropPosition();

    AvatarCropImage.style.transform =
        "translate(-50%, -50%) translate(" + CropOffsetX + "px, " + CropOffsetY + "px) " +
        "rotate(" + CropRotation + "deg) scale(" + GetCropScale() + ")";
}

function SetCropZoom(zoom, pointX, pointY) {
    if (!CropImage) return;

    var x = pointX || 0;
    var y = pointY || 0;
    var next = Math.min(Number(AvatarCropZoom.max), Math.max(Number(AvatarCropZoom.min), zoom));
    var ratio = next / CropZoom;

    CropOffsetX = x + (CropOffsetX - x) * ratio;
    CropOffsetY = y + (CropOffsetY - y) * ratio;
    CropZoom = next;
    AvatarCropZoom.value = String(next);

    RenderCropImage();
}

function MoveCrop(distanceX, distanceY) {
    CropOffsetX += distanceX;
    CropOffsetY += distanceY;

    RenderCropImage();
}

function RotateCrop() {
    if (!CropImage) return;

    var x = CropOffsetX;

    CropRotation = (CropRotation + 90) % 360;
    CropOffsetX = -CropOffsetY;
    CropOffsetY = x;

    RenderCropImage();
}

function GetCropPoint(clientX, clientY) {
    var bounds = AvatarCropViewport.getBoundingClientRect();

    return {
        x: clientX - bounds.left - bounds.width / 2,
        y: clientY - bounds.top - bounds.height / 2
    };
}

function GetCropGesture() {
    var points = Array.from(CropPointers.values());
    var first = points[0];
    var second = points[1] || first;

    return {
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
        distance: Math.hypot(second.x - first.x, second.y - first.y)
    };
}

function HandleCropPointerDown(e) {
    if (!CropImage || e.button !== 0 || CropPointers.size >= 2) return;

    e.preventDefault();

    AvatarCropViewport.setPointerCapture(e.pointerId);
    CropPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    AvatarCropViewport.classList.add("Dragging");
}

function HandleCropPointerMove(e) {
    if (!CropPointers.has(e.pointerId)) return;

    var before = GetCropGesture();

    CropPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    var after = GetCropGesture();

    MoveCrop(after.x - before.x, after.y - before.y);

    if (before.distance && after.distance) {
        var point = GetCropPoint(after.x, after.y);

        SetCropZoom(CropZoom * (after.distance / before.distance), point.x, point.y);
    }
}

function HandleCropPointerEnd(e) {
    CropPointers.delete(e.pointerId);

    if (!CropPointers.size) {
        AvatarCropViewport.classList.remove("Dragging");
    }
}

function HandleCropWheel(e) {
    e.preventDefault();

    var delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    var point = GetCropPoint(e.clientX, e.clientY);

    SetCropZoom(CropZoom * Math.exp(-delta * 0.0015), point.x, point.y);
}

function HandleCropKey(e) {
    if (!CropImage) return;

    var step = e.shiftKey ? 32 : 8;
    var actions = {
        ArrowLeft: function () { MoveCrop(-step, 0); },
        ArrowRight: function () { MoveCrop(step, 0); },
        ArrowUp: function () { MoveCrop(0, -step); },
        ArrowDown: function () { MoveCrop(0, step); },
        "+": function () { SetCropZoom(CropZoom * 1.1); },
        "=": function () { SetCropZoom(CropZoom * 1.1); },
        "-": function () { SetCropZoom(CropZoom / 1.1); }
    };

    if (actions[e.key]) {
        e.preventDefault();
        actions[e.key]();
    }
}

function OpenAvatarCrop(file) {
    CloseAvatarCrop();

    var url = URL.createObjectURL(file);
    var loading = new Image();

    CropImageUrl = url;

    loading.onload = function () {
        if (CropImageUrl !== url) return;

        AvatarCropModal.hidden = false;

        if (!AvatarCropMask.offsetWidth) {
            CloseAvatarCrop();
            ProfileAvatarFile.value = "";
            SetProfileMessage("Unable To Open The Image Editor.");
            return;
        }

        CropImage = loading;
        CropSize = 0;
        CropZoom = 1;
        CropRotation = 0;
        CropOffsetX = 0;
        CropOffsetY = 0;

        AvatarCropZoom.value = "1";
        AvatarCropImage.style.width = CropImage.naturalWidth + "px";
        AvatarCropImage.style.height = CropImage.naturalHeight + "px";
        AvatarCropImage.src = url;
        AvatarCropImage.hidden = false;

        RenderCropImage();
    };

    loading.onerror = function () {
        if (CropImageUrl !== url) return;

        CloseAvatarCrop();
        ProfileAvatarFile.value = "";
        SetProfileMessage("Unable To Read This Image.");
    };

    loading.src = url;
}

function CloseAvatarCrop() {
    AvatarCropModal.hidden = true;
    AvatarCropViewport.classList.remove("Dragging");
    CropPointers.clear();

    RevokeCropImageUrl();

    CropImage = null;
    AvatarCropImage.hidden = true;
    AvatarCropImage.removeAttribute("src");
}

function CancelAvatarCrop() {
    ProfileAvatarFile.value = "";
    CloseAvatarCrop();
}

function HandleAvatarFileSelection() {
    var file = ProfileAvatarFile.files && ProfileAvatarFile.files[0];

    SetProfileMessage("");

    if (!file) return;

    var problem = "";

    if (["image/jpeg", "image/png", "image/webp", "image/gif"].indexOf(file.type) === -1) {
        problem = "Please Select A JPG, PNG, WebP, Or GIF Image.";
    } else if (file.size > MaximumAvatarSize) {
        problem = "Your Image Cannot Exceed 5 MB.";
    } else if (file.size === 0) {
        problem = "This Image Is Empty.";
    }

    if (problem) {
        ProfileAvatarFile.value = "";
        SetProfileMessage(problem);
        return;
    }

    OpenAvatarCrop(file);
}

function CreateCroppedAvatar() {
    if (!CropImage || !CropSize) {
        throw new Error("AvatarCropUnavailable");
    }

    var canvas = document.createElement("canvas");
    var context = canvas.getContext("2d");

    if (!context) {
        throw new Error("AvatarCropUnavailable");
    }

    canvas.width = AvatarOutputSize;
    canvas.height = AvatarOutputSize;

    context.imageSmoothingQuality = "high";
    context.fillRect(0, 0, AvatarOutputSize, AvatarOutputSize);

    context.translate(AvatarOutputSize / 2, AvatarOutputSize / 2);
    context.scale(AvatarOutputSize / CropSize, AvatarOutputSize / CropSize);
    context.translate(CropOffsetX, CropOffsetY);
    context.rotate((CropRotation * Math.PI) / 180);
    context.scale(GetCropScale(), GetCropScale());
    context.drawImage(CropImage, -CropImage.naturalWidth / 2, -CropImage.naturalHeight / 2);

    return canvas.toDataURL("image/jpeg", 0.85);
}

function SaveCroppedAvatar() {
    if (!CropImage) return;

    try {
        SelectedAvatarUrl = CreateCroppedAvatar();

        SetAvatarPreview(SelectedAvatarUrl);
        ProfileAvatarFile.value = "";
        CloseAvatarCrop();
    } catch (error) {
        CancelAvatarCrop();
        SetProfileMessage("Unable To Process This Image. Please Try Again.");
    }
}

function ShowView(view) {
    SignInView.hidden = view !== "SignIn";
    SignUpView.hidden = view !== "SignUp";
    AuthenticatedView.hidden = view !== "Authenticated";

    SignInMessage.textContent = "";
    SignUpMessage.textContent = "";
    SetProfileMessage("");

    AuthContainer.scrollTop = 0;
}

function SetProfileMessage(text, success) {
    ProfileMessage.textContent = text;
    ProfileMessage.classList.toggle("Success", !!success);
}

function SetButtonState(button, disabled, text) {
    button.disabled = disabled;
    button.textContent = text;
}

function GetAuthMessage(code) {
    var messages = {
        "auth/email-already-in-use": "This Email Address Is Already Registered.",
        "auth/invalid-email": "Please Enter A Valid Email Address.",
        "auth/invalid-credential": "The Email Or Password Is Incorrect.",
        "auth/invalid-login-credentials": "The Email Or Password Is Incorrect.",
        "auth/user-not-found": "No Account Was Found With This Email.",
        "auth/wrong-password": "The Password Is Incorrect.",
        "auth/weak-password": "Your Password Is Too Weak.",
        "auth/too-many-requests": "Too Many Attempts. Please Try Again Later.",
        "auth/network-request-failed": "Please Check Your Internet Connection.",
        "auth/operation-not-allowed": "Email And Password Sign In Is Not Enabled.",
        "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "The Firebase Configuration Is Invalid.",
        "auth/app-not-authorized": "This Website Is Not Authorized To Use Firebase Authentication.",
        "auth/requests-to-this-api-identitytoolkit-method-are-blocked": "Firebase Authentication Requests Are Currently Blocked.",
        "auth/quota-exceeded": "The Authentication Request Limit Has Been Reached. Please Try Again Later."
    };

    return messages[code] || "Something Went Wrong. Please Try Again.";
}

function GetUsernameErrorMessage(error) {
    if (error.message === "UsernameTaken") return "That Username Is Already Taken.";
    if (error.message === "UsernameReservationInvalid") return "Your Username Reservation Could Not Be Verified.";
    if (error.message === "ProfileNotFound") return "Your Profile Could Not Be Found.";
    return "Unable To Save Your Profile. Please Try Again.";
}

function ValidateProfile(username, displayName) {
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        return "Usernames Must Be 3 To 20 Characters And Contain Only Lowercase Letters, Numbers, And Underscores.";
    }

    if (displayName.length < 1 || displayName.length > 32) {
        return "Display Names Must Be Between 1 And 32 Characters.";
    }

    return null;
}

function MigrateUserProfile(user) {
    var userRef = doc(Db, "Users", user.uid);
    var profileRef = doc(Db, "Profiles", user.uid);

    return runTransaction(Db, function (transaction) {
        return Promise.all([transaction.get(userRef), transaction.get(profileRef)]).then(function (results) {
            var userSnapshot = results[0];
            var profileSnapshot = results[1];

            if (!userSnapshot.exists()) throw new Error("ProfileNotFound");

            var userData = userSnapshot.data();
            var source = profileSnapshot.exists() ? profileSnapshot.data() : userData;
            var username = source.Username && source.Username.toLowerCase();

            if (!username) throw new Error("ProfileNotFound");

            var usernameRef = doc(Db, "Usernames", username);

            return transaction.get(usernameRef).then(function (usernameSnapshot) {
                if (usernameSnapshot.exists() && usernameSnapshot.data().Uid !== user.uid) {
                    throw new Error("UsernameReservationInvalid");
                }

                if (!profileSnapshot.exists()) {
                    if (!userData.DisplayName) throw new Error("ProfileNotFound");

                    transaction.set(profileRef, {
                        Username: username,
                        DisplayName: userData.DisplayName,
                        AvatarUrl: userData.AvatarUrl || "",
                        CreatedAt: serverTimestamp(),
                        UpdatedAt: serverTimestamp()
                    });
                }

                if (!usernameSnapshot.exists()) {
                    transaction.set(usernameRef, {
                        Uid: user.uid,
                        Username: username,
                        CreatedAt: serverTimestamp()
                    });
                }
            });
        });
    });
}

function DrawTypingPreview() {
    SetEmojiText(document.getElementById("PreviewName"), ProfileDisplayName.value.trim() || "Display Name");
    document.getElementById("PreviewWord").textContent =
        document.getElementById("ProfileTypingText").value.trim() || "typing";
}

function ResetProfileForm() {
    ProfileUsername.value = (CurrentProfile && CurrentProfile.Username) || "";
    ProfileDisplayName.value = (CurrentProfile && CurrentProfile.DisplayName) || "";

    document.getElementById("ProfileTypingText").value = (CurrentProfile && CurrentProfile.TypingText) || "";
    DrawTypingPreview();

    SelectedAvatarUrl = "";
    ProfileAvatarFile.value = "";

    CloseAvatarCrop();
    SetAvatarPreview(CurrentAvatarUrl);
}

function OpenSettings() {
    CloseMenu();
    CloseLightbox();
    ResetProfileForm();
    ShowView("Authenticated");
    ChatContainer.hidden = true;
    AuthContainer.classList.add("SettingsPage");
    AuthContainer.hidden = false;
    AuthContainer.scrollTop = 0;
}

function CloseSettings() {
    ResetProfileForm();
    AuthContainer.hidden = true;
    AuthContainer.classList.remove("SettingsPage");
    ChatContainer.hidden = false;
    if (Stuck) ScrollToBottom();
}

function LoadAuthenticatedUser(user) {
    ShowLoading();

    if (PresenceUserId && PresenceUserId !== user.uid) StopPresence();

    CurrentUser = user;

    function isStale() {
        return !Auth.currentUser || Auth.currentUser.uid !== user.uid;
    }

    return MigrateUserProfile(user)
        .then(function () {
            return Promise.all([
                getDoc(doc(Db, "Users", user.uid)),
                getDoc(doc(Db, "Profiles", user.uid))
            ]);
        })
        .then(function (results) {
            if (isStale()) return;

            if (!results[0].exists() || !results[1].exists()) {
                throw new Error("ProfileNotFound");
            }

            var profile = results[1].data();

            CurrentProfile = profile;
            CurrentAvatarUrl = profile.AvatarUrl || "";
            ResetProfileForm();

            AuthenticatedMessage.textContent = "Signed In As @" + profile.Username;

            AuthContainer.hidden = true;
            ChatContainer.hidden = false;
            SetChatAvailable(true);

            ProfileCache.set(user.uid, Object.assign({}, profile, { Uid: user.uid }));

            StartChat();

            StartPresence(user);
        })
        .catch(function (failure) {
            if (isStale()) return;

            StopPresence();
            StopChat();

            AuthContainer.hidden = true;
            ChatContainer.hidden = false;
            SetChatAvailable(false);

            LoadError = failure.message === "ProfileNotFound"
                ? "Your Profile Could Not Be Found."
                : "Unable To Load Your Account. Please Refresh The Page Or Sign Out.";
            UpdateStatus();
            HideLoading();
        });
}

function SignUp(e) {
    e.preventDefault();

    var username = document.getElementById("SignUpUsername").value.trim().toLowerCase();
    var displayName = document.getElementById("SignUpDisplayName").value.trim();
    var email = document.getElementById("SignUpEmail").value.trim();
    var password = document.getElementById("SignUpPassword").value;
    var confirmation = document.getElementById("ConfirmPassword").value;

    var problem = "";

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        problem = "Usernames Must Be 3 To 20 Characters And Contain Only Lowercase Letters, Numbers, And Underscores.";
    } else if (displayName.length < 1 || displayName.length > 32) {
        problem = "Please Enter A Display Name Between 1 And 32 Characters.";
    } else if (password.length < 8) {
        problem = "Your Password Must Contain At Least 8 Characters.";
    } else if (password !== confirmation) {
        problem = "Your Passwords Do Not Match.";
    }

    SignUpMessage.textContent = problem;
    if (problem) return;

    SignUpInProgress = true;
    SetButtonState(SignUpButton, true, "Creating Account...");

    var credential = null;
    var created = false;

    function showFailure(error) {
        SignUpMessage.textContent = error.message === "UsernameTaken"
            ? "That Username Is Already Taken."
            : GetAuthMessage(error.code);
    }

    createUserWithEmailAndPassword(Auth, email, password)
        .then(function (result) {
            credential = result;

            var user = result.user;
            var usernameRef = doc(Db, "Usernames", username);

            return runTransaction(Db, function (transaction) {
                return transaction.get(usernameRef).then(function (snapshot) {
                    if (snapshot.exists()) throw new Error("UsernameTaken");

                    transaction.set(doc(Db, "Users", user.uid), {
                        Email: user.email,
                        CreatedAt: serverTimestamp()
                    });

                    transaction.set(doc(Db, "Profiles", user.uid), {
                        Username: username,
                        DisplayName: displayName,
                        AvatarUrl: "",
                        CreatedAt: serverTimestamp(),
                        UpdatedAt: serverTimestamp()
                    });

                    transaction.set(usernameRef, {
                        Uid: user.uid,
                        Username: username,
                        CreatedAt: serverTimestamp()
                    });
                });
            });
        })
        .then(function () {
            created = true;
            return LoadAuthenticatedUser(credential.user).then(function () { SignUpForm.reset(); });
        })
        .catch(function (error) {
            if (!credential || created) {
                showFailure(error);
                return;
            }

            return deleteUser(credential.user).then(
                function () { showFailure(error); },
                function () {
                    SignUpMessage.textContent = "Account Cleanup Could Not Be Completed. Please Contact Support.";
                }
            );
        })
        .finally(function () {
            SignUpInProgress = false;
            SetButtonState(SignUpButton, false, "Create Account");
        });
}

function SignIn(e) {
    e.preventDefault();

    var email = document.getElementById("SignInEmail").value.trim();
    var password = document.getElementById("SignInPassword").value;

    SignInMessage.textContent = "";
    SetButtonState(SignInButton, true, "Signing In...");

    signInWithEmailAndPassword(Auth, email, password)
        .then(function () { SignInForm.reset(); })
        .catch(function (error) {
            var incorrect = [
                "auth/user-not-found",
                "auth/wrong-password",
                "auth/invalid-credential",
                "auth/invalid-login-credentials"
            ];

            SignInMessage.textContent = incorrect.indexOf(error.code) !== -1
                ? "The Email Or Password Is Incorrect."
                : GetAuthMessage(error.code);
        })
        .finally(function () {
            SetButtonState(SignInButton, false, "Sign In");
        });
}

function SaveProfile(e) {
    e.preventDefault();

    if (!CurrentUser) {
        SetProfileMessage("Please Sign In Again.");
        return;
    }

    var user = CurrentUser;
    var username = ProfileUsername.value.trim().toLowerCase();
    var displayName = ProfileDisplayName.value.trim();
    var typingText = document.getElementById("ProfileTypingText").value.trim();
    var avatarUrl = SelectedAvatarUrl || CurrentAvatarUrl;
    var problem = ValidateProfile(username, displayName);

    SetProfileMessage(problem || "");
    if (problem) return;

    SetButtonState(SaveProfileButton, true, "Saving Changes...");

    var profileRef = doc(Db, "Profiles", user.uid);

    runTransaction(Db, function (transaction) {
        return transaction.get(profileRef).then(function (profileSnapshot) {
            if (!profileSnapshot.exists()) throw new Error("ProfileNotFound");

            var previous = profileSnapshot.data().Username.toLowerCase();
            var renamed = username !== previous;
            var previousRef = doc(Db, "Usernames", previous);
            var nextRef = doc(Db, "Usernames", username);

            return Promise.all([
                transaction.get(previousRef),
                renamed ? transaction.get(nextRef) : null
            ]).then(function (results) {
                if (!results[0].exists() || results[0].data().Uid !== user.uid) {
                    throw new Error("UsernameReservationInvalid");
                }

                if (renamed) {
                    if (results[1].exists()) throw new Error("UsernameTaken");

                    transaction.delete(previousRef);
                    transaction.set(nextRef, {
                        Uid: user.uid,
                        Username: username,
                        CreatedAt: serverTimestamp()
                    });
                }

                transaction.update(profileRef, {
                    Username: username,
                    DisplayName: displayName,
                    TypingText: typingText,
                    AvatarUrl: avatarUrl,
                    UpdatedAt: serverTimestamp()
                });
            });
        });
    })
        .then(function () {
            if (!CurrentUser || CurrentUser.uid !== user.uid) return;

            var profile = Object.assign({}, ProfileCache.get(user.uid), {
                Username: username,
                DisplayName: displayName,
                TypingText: typingText,
                AvatarUrl: avatarUrl,
                Uid: user.uid
            });

            CurrentAvatarUrl = avatarUrl;
            SelectedAvatarUrl = "";
            ProfileAvatarFile.value = "";

            SetAvatarPreview(CurrentAvatarUrl);

            CurrentProfile = profile;
            ProfileCache.set(user.uid, profile);
            UpdateMessageProfiles(user.uid);

            AuthenticatedMessage.textContent = "Signed In As @" + username;
            SetProfileMessage("Your Profile Has Been Updated.", true);
        })
        .catch(function (error) {
            SetProfileMessage(GetUsernameErrorMessage(error));
        })
        .finally(function () {
            SetButtonState(SaveProfileButton, false, "Save Changes");
        });
}

function SignOutUser() {
    ChatSignOutButton.disabled = true;
    ChatSignOutButton.setAttribute("aria-label", "Signing Out");
    ChatSignOutButton.querySelector("span").textContent = "Signing Out";
    StopPresence();

    signOut(Auth)
        .catch(function (error) {
            ShowNotice("Unable To Sign Out: " + GetErrorCode(error));
            if (CurrentUser && !Input.disabled) StartPresence(CurrentUser);
        })
        .finally(function () {
            ChatSignOutButton.disabled = false;
            ChatSignOutButton.setAttribute("aria-label", "Sign Out");
            ChatSignOutButton.querySelector("span").textContent = "Sign Out";
        });
}

function HandleSignedOut() {
    StopPresence();

    CurrentUser = null;
    CurrentProfile = null;
    CurrentAvatarUrl = "";
    ResetProfileForm();
    StopChat();

    ChatContainer.hidden = true;

    ShowView("SignIn");
    AuthContainer.hidden = false;

    HideLoading();
}

var ViewportFrame = 0;
var IsIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
var PredictedHeight = 0;
var PredictTimer = null;
var PickerOpen = false;

function IsTouchDevice() {
    return window.matchMedia("(pointer: coarse)").matches;
}

var FullHeights = {};

function IsKeyboardOpen() {
    var viewport = window.visualViewport;
    if (!viewport || !IsTouchDevice()) return false;
    var side = window.innerWidth > window.innerHeight ? "Landscape" : "Portrait";
    var height = viewport.height * viewport.scale;
    FullHeights[side] = Math.max(FullHeights[side] || 0, height);
    return document.activeElement === Input && FullHeights[side] - height > 150;
}

function OpenPicker() {
    if (IsTouchDevice()) {
        Input.blur();
        ClearPrediction();
        PickerOpen = true;
        ApplyViewport();
    }
    FileInput.click();
}

function ClosePicker() {
    if (!PickerOpen) return;
    PickerOpen = false;
    SyncViewport();
}


function KeyboardKey() {
    return "AuroraKeyboard:" + (window.innerWidth > window.innerHeight ? "Landscape" : "Portrait");
}

function ReadKeyboardHeight() {
    try { return Number(localStorage.getItem(KeyboardKey())) || 0; } catch (error) { return 0; }
}

function SaveKeyboardHeight(height) {
    try { localStorage.setItem(KeyboardKey(), String(Math.round(height))); } catch (error) {}
}

function ClearPrediction() {
    clearTimeout(PredictTimer);
    PredictedHeight = 0;
}

function ApplyViewport() {
    ViewportFrame = 0;
    var viewport = window.visualViewport;
    IsKeyboardOpen();

    if (!viewport) {
        ChatContainer.style.setProperty("--ViewportTop", "0px");
        ChatContainer.style.setProperty("--ViewportHeight", window.innerHeight + "px");
        return;
    }

    var visibleTop = Math.max(0, viewport.offsetTop || 0);
    var visibleHeight = Math.max(1, viewport.height || window.innerHeight);
    var keyboard = window.innerHeight - visibleHeight;

    if (PickerOpen) {
        ChatContainer.style.setProperty("--ViewportTop", "0px");
        ChatContainer.style.setProperty("--ViewportHeight", window.innerHeight + "px");
        return;
    }

    if (IsIOS && document.activeElement === Input && keyboard > 150 && viewport.scale < 1.01) {
        SaveKeyboardHeight(keyboard);
        ClearPrediction();
    }

    if (PredictedHeight) visibleHeight = Math.min(visibleHeight, PredictedHeight);

    if (IsTouchDevice() && document.activeElement !== Input && viewport.scale < 1.01) {
        visibleTop = 0;
        visibleHeight = window.innerHeight;
    }

    ChatContainer.style.setProperty("--ViewportTop", Math.round(visibleTop) + "px");
    ChatContainer.style.setProperty("--ViewportHeight", Math.round(visibleHeight) + "px");
}

function SyncViewport() {
    if (ViewportFrame) cancelAnimationFrame(ViewportFrame);
    ViewportFrame = requestAnimationFrame(ApplyViewport);
}

if (IsIOS) {
    var InputTouch = null;
    var NeedsFreshFocus = false;
    var LastFocusAt = 0;

    var MarkFreshFocus = function () { NeedsFreshFocus = true; };
    document.addEventListener("visibilitychange", MarkFreshFocus);
    window.addEventListener("pagehide", MarkFreshFocus);
    window.addEventListener("pageshow", MarkFreshFocus);
    document.addEventListener("touchend", function () { NeedsFreshFocus = false; });

    Input.addEventListener("focus", function () { LastFocusAt = Date.now(); });

    Input.addEventListener("touchstart", function (e) {
        if (document.activeElement === Input) {
            var viewport = window.visualViewport;
            var keyboardOpen = viewport && window.innerHeight - viewport.height > 150;
            if (NeedsFreshFocus || (!keyboardOpen && Date.now() - LastFocusAt > 1200)) Input.blur();
        }

        InputTouch = e.touches.length === 1
            ? { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() }
            : null;
    }, { passive: true });

    Input.addEventListener("touchend", function (e) {
        var start = InputTouch;
        InputTouch = null;
        if (!start || Input.disabled || document.activeElement === Input || !e.cancelable) return;

        var t = e.changedTouches[0];
        if (Math.abs(t.clientX - start.x) > 10 || Math.abs(t.clientY - start.y) > 10 || Date.now() - start.time > 400) return;

        e.preventDefault();
        Input.style.transform = "translateY(-2000px)";
        Input.focus({ preventScroll: true });
        Input.setSelectionRange(Input.value.length, Input.value.length);
        setTimeout(function () { Input.style.transform = ""; }, 100);
    });

    Input.addEventListener("focus", function () {
        if (PickerOpen) return;
        var keyboard = ReadKeyboardHeight();
        if (!keyboard || keyboard > window.innerHeight * 0.7) return;

        ClearPrediction();
        PredictedHeight = window.innerHeight - keyboard;
        ApplyViewport();
        PredictTimer = setTimeout(function () {
            PredictedHeight = 0;
            SyncViewport();
        }, 1000);
    });

    Input.addEventListener("blur", function () {
        ClearPrediction();
        ApplyViewport();
    });
}

if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", SyncViewport, { passive: true });
    window.visualViewport.addEventListener("scroll", SyncViewport, { passive: true });
}
window.addEventListener("resize", SyncViewport, { passive: true });
window.addEventListener("orientationchange", SyncViewport, { passive: true });
SyncViewport();

Input.addEventListener("input", ResizeInput);
Input.addEventListener("input", UpdateSuggest);
Input.addEventListener("input", function () { SetTyping(!!Input.value && !Editing); });
Input.addEventListener("blur", function () { SetTyping(false); });
Input.addEventListener("keyup", UpdateSuggest);
Input.addEventListener("click", UpdateSuggest);
Input.addEventListener("blur", CloseSuggest);

var ShiftHeld = false;

Input.addEventListener("keyup", function () { ShiftHeld = false; });

Input.addEventListener("beforeinput", function (e) {
    if (e.isComposing || e.inputType !== "insertLineBreak" || ShiftHeld) return;
    e.preventDefault();
    Send();
});

Input.addEventListener("keydown", function (e) {
    ShiftHeld = e.shiftKey;

    if (e.isComposing) return;

    if (!EmojiSuggest.hidden) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            SuggestIndex = (SuggestIndex + (e.key === "ArrowDown" ? 1 : -1) + SuggestMatches.length) % SuggestMatches.length;
            MarkSuggest(true);
            return;
        }
        if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && !IsTouchDevice())) {
            e.preventDefault();
            ChooseSuggest();
            return;
        }
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            SuggestDismissed = SuggestStart + ":" + SuggestQuery;
            CloseSuggest();
            return;
        }
    }

    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        Send();
    } else if (e.key === "Enter" && ContinueQuote()) {
        e.preventDefault();
    }
});

["selectstart"].forEach(function (type) {
    document.addEventListener(type, function (e) {
        if (!Menu.hidden) e.preventDefault();
    });
});

var PressedReply = null;

function ReleaseReplyPress() {
    var item = PressedReply;
    PressedReply = null;
    if (item) setTimeout(function () {
        if (PressedReply !== item) item.classList.remove("ReplyPressed");
    }, 60);
}

Page.addEventListener("pointerdown", function (e) {
    var jump = e.target.closest(".ReplyJump");
    if (!jump) return;
    PressedReply = jump.closest(".Item");
    PressedReply.classList.add("ReplyPressed");
});

document.addEventListener("pointerup", ReleaseReplyPress, true);
document.addEventListener("pointercancel", ReleaseReplyPress, true);

function BlurForBackground(e) {
    if ((document.hidden || (e && e.type === "pagehide")) && document.activeElement === Input) Input.blur();
    SyncViewport();
}

document.addEventListener("visibilitychange", BlurForBackground);
window.addEventListener("pagehide", BlurForBackground);
window.addEventListener("pageshow", function () { SyncViewport(); });

ReplyBar.addEventListener("mousedown", function (e) {
    if (document.activeElement === Input) e.preventDefault();
});

ReplyBar.addEventListener("click", function () {
    CancelBar();
    if (!IsTouchDevice()) FocusInput();
});

ReplyBar.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    CancelBar();
    FocusInput();
});

AttachButton.innerHTML = Icon("plus");
FileInput.multiple = true;

var SwallowInputTap = false;

Input.addEventListener("focus", function () {
    if (PickerOpen) Input.blur();
});

Input.addEventListener("touchend", function (e) {
    if (!SwallowInputTap) return;
    SwallowInputTap = false;
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
}, true);

AttachButton.addEventListener("click", function () {
    if (AttachButton.disabled || AttachButton.classList.contains("Empty")) return;
    AttachButton.classList.add("Pressed");
    AttachButton.blur();
    OpenPicker();
});

AttachButton.addEventListener("pointerleave", function () {
    AttachButton.classList.remove("Pressed");
});

FileInput.addEventListener("cancel", ClosePicker);
document.addEventListener("touchstart", function (e) {
    SwallowInputTap = PickerOpen && e.target === Input;
    ClosePicker();
}, { capture: true, passive: true });

FileInput.addEventListener("change", function () {
    ClosePicker();
    SetPending(FileInput.files);
    FileInput.value = "";
});

Input.addEventListener("paste", function (e) {
    var file = FirstImage(e.clipboardData && e.clipboardData.files);
    if (!file) return;
    e.preventDefault();
    SetPending(e.clipboardData.files);
});

document.addEventListener("dragover", function (e) {
    if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, "Files") !== -1) e.preventDefault();
});

document.addEventListener("drop", function (e) {
    var file = FirstImage(e.dataTransfer && e.dataTransfer.files);
    if (!file) return;
    e.preventDefault();
    SetPending(e.dataTransfer.files);
});

document.addEventListener("dragstart", function (e) {
    if (e.target.closest && e.target.closest(".Photo, .Gif, .Embed, .Lightbox")) e.preventDefault();
});

document.addEventListener("click", function (e) {
    var name = e.target.closest(".Item .Name, .Item .Avatar");
    if (name) OpenUser(name.dataset.user);
});

Page.addEventListener("keydown", function (e) {
    if ((e.key !== "Enter" && e.key !== " ") || !e.target.classList.contains("Item")) return;
    e.preventDefault();
    var rect = e.target.getBoundingClientRect();
    OpenMenu(e.target, rect.left + 56, rect.top + 24);
    if (!Menu.hidden) Menu.querySelector("button").focus({ preventScroll: true });
});

document.addEventListener("pointerdown", function (e) {
    if (!Menu.contains(e.target) && e.target !== MenuShade) CloseMenu();
});

document.addEventListener("wheel", function () { PendingJump = null; }, { passive: true });

Scroller.addEventListener("scroll", function () {
    if (ChatContainer.hidden) return;
    var top = Scroller.scrollTop;
    if (JumpLock) Stuck = false;
    else if (IsAtBottom()) Stuck = true;
    else if (top < LastScrollTop - 1) Stuck = false;
    else if (Stuck) ScrollToBottom();
    LastScrollTop = Scroller.scrollTop;
    SaveAnchor();
    SyncJump();
    if (Scroller.scrollTop <= 1500) LoadOlderMessages();
});

window.addEventListener("resize", function () {
    SyncViewport();
    ResizeInput();
    if (!AvatarCropModal.hidden) RenderCropImage();
});

window.addEventListener("blur", CloseMenu);

Lightbox.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    if (!ZoomPointers.size) {
        ZoomMoved = false;
        ZoomTravel = 0;
    }
    ZoomPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
});

Lightbox.addEventListener("pointermove", function (e) {
    var point = ZoomPointers.get(e.pointerId);
    if (!point) return;
    var before = PinchState();
    ZoomTravel += Math.hypot(e.clientX - point.x, e.clientY - point.y);
    point.x = e.clientX;
    point.y = e.clientY;
    var after = PinchState();
    if (ZoomPointers.size > 1 || ZoomTravel > 8) {
        if (!ZoomMoved && e.pointerType === "mouse") Lightbox.setPointerCapture(e.pointerId);
        ZoomMoved = true;
    }
    if (before.spread && after.spread) ZoomTo(before.x, before.y, Zoom.scale * after.spread / before.spread);
    Zoom.x += after.x - before.x;
    Zoom.y += after.y - before.y;
    ApplyZoom(false);
});

["pointerup", "pointercancel"].forEach(function (type) {
    document.addEventListener(type, function (e) { ZoomPointers.delete(e.pointerId); });
});

Lightbox.addEventListener("click", function (e) {
    if (ZoomMoved) {
        ZoomMoved = false;
        return;
    }
    if (e.target === Lightbox) {
        CloseLightbox();
        return;
    }
    ZoomTo(e.clientX, e.clientY, Zoom.scale > 1 ? 1 : 1.6);
    ApplyZoom(true);
});
["touchmove", "gesturestart"].forEach(function (type) {
    Lightbox.addEventListener(type, function (e) { e.preventDefault(); }, { passive: false });
});
Lightbox.addEventListener("wheel", function (e) { e.preventDefault(); }, { passive: false });

document.addEventListener("click", function (e) {
    var media = e.target.closest(".Photo, .Gif");
    if (media && Menu.hidden) OpenLightbox(media);
});

document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || e.isComposing) return;

    if (!Popup.hidden) Popup.hidden = true;
    else if (!AvatarCropModal.hidden) CancelAvatarCrop();
    else if (!AuthContainer.hidden) {
        if (!AuthenticatedView.hidden) CloseSettings();
    } else if (!Lightbox.hidden) CloseLightbox();
    else if (!Menu.hidden) {
        var item = Menu.contains(document.activeElement) ? MenuItem : null;
        CloseMenu();
        if (item) item.focus({ preventScroll: true });
    } else if (PendingImages.length || PreparingImage) ClearPending();
    else if (Editing || ReplyingTo !== null) CancelBar();
});

document.addEventListener("visibilitychange", function () {
    if (!document.hidden) RefreshTimes();
});

setInterval(RefreshTimes, 60000);

ShowSignUp.addEventListener("click", function () { ShowView("SignUp"); });
ShowSignIn.addEventListener("click", function () { ShowView("SignIn"); });

ProfileSettingsButton.addEventListener("click", OpenSettings);
CloseProfileSettings.addEventListener("click", CloseSettings);
ChatSignOutButton.addEventListener("click", SignOutUser);

SignUpForm.addEventListener("submit", SignUp);
SignInForm.addEventListener("submit", SignIn);
ProfileForm.addEventListener("submit", SaveProfile);

ProfileAvatarFile.addEventListener("change", HandleAvatarFileSelection);

AvatarCropZoom.addEventListener("input", function () { SetCropZoom(Number(AvatarCropZoom.value)); });
AvatarCropZoomOut.addEventListener("click", function () { SetCropZoom(CropZoom / 1.2); });
AvatarCropZoomIn.addEventListener("click", function () { SetCropZoom(CropZoom * 1.2); });
AvatarCropRotate.addEventListener("click", RotateCrop);
AvatarCropSave.addEventListener("click", SaveCroppedAvatar);
AvatarCropCancel.addEventListener("click", CancelAvatarCrop);
AvatarCropClose.addEventListener("click", CancelAvatarCrop);

AvatarCropModal.addEventListener("pointerdown", function (e) {
    CropBackdropPressed = e.target === AvatarCropModal;
});

AvatarCropModal.addEventListener("click", function (e) {
    if (CropBackdropPressed && e.target === AvatarCropModal) CancelAvatarCrop();
});

AvatarCropViewport.addEventListener("pointerdown", HandleCropPointerDown);
AvatarCropViewport.addEventListener("pointermove", HandleCropPointerMove);
AvatarCropViewport.addEventListener("pointerup", HandleCropPointerEnd);
AvatarCropViewport.addEventListener("pointercancel", HandleCropPointerEnd);
AvatarCropViewport.addEventListener("lostpointercapture", HandleCropPointerEnd);
AvatarCropViewport.addEventListener("wheel", HandleCropWheel, { passive: false });
AvatarCropViewport.addEventListener("keydown", HandleCropKey);

Input.addEventListener("input", function (e) {
    if (NativeEmoji || e.isComposing || e.inputType !== "insertText" || !e.data) return;
    var found = e.data.match(EmojiPattern);
    if (!found || found.join("") !== e.data || BareTextSymbols.indexOf(e.data) !== -1) return;
    var caret = Input.selectionStart;
    if (/^[ \u2005]/.test(Input.value.slice(caret))) return;
    Input.setRangeText("\u2005", caret, caret, "end");
    ResizeInput();
});

var SendButton = document.getElementById("Send");
SendButton.addEventListener("mousedown", function (e) {
    if (document.activeElement === Input) e.preventDefault();
});
SendButton.addEventListener("click", function () {
    Send();
    if (!IsTouchDevice()) FocusInput();
});

var FittedWidth = 0;
new ResizeObserver(function () {
    var width = Page.clientWidth;
    if (!width || width === FittedWidth) return;
    FittedWidth = width;
    KeepPlace(function () { Page.querySelectorAll(".ReplySnippet").forEach(FitSnippet); });
}).observe(Page);

ProfileDisplayName.addEventListener("input", DrawTypingPreview);
document.getElementById("ProfileTypingText").addEventListener("input", DrawTypingPreview);
SyncSend();

onAuthStateChanged(Auth, function (user) {
    if (SignUpInProgress) return;

    if (user) LoadAuthenticatedUser(user);
    else HandleSignedOut();
});