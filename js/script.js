import { Auth, Db, RealtimeDb } from "./firebase.js";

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
    onSnapshot,
    getDocs,
    startAfter,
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

const AuthContainer = document.querySelector(".AuthContainer");

const ChatContainer = document.getElementById("ChatContainer");
const MessageList = document.getElementById("MessageList");
const ChatStatus = document.getElementById("ChatStatus");
const MessageTemplate = document.getElementById("MessageTemplate");

const ChatComposer = document.getElementById("ChatComposer");
const MessageInput = document.getElementById("MessageInput");
const SendMessageButton = document.getElementById("SendMessageButton");

const ReplyPreview = document.getElementById("ReplyPreview");
const ReplyPreviewText = document.getElementById("ReplyPreviewText");
const CancelReplyButton = document.getElementById("CancelReplyButton");

const ProfileSettingsButton = document.getElementById("ProfileSettingsButton");
const ChatSignOutButton = document.getElementById("ChatSignOutButton");

const SignInView = document.getElementById("SignInView");
const SignUpView = document.getElementById("SignUpView");
const AuthenticatedView = document.getElementById("AuthenticatedView");

const SignInForm = document.getElementById("SignInForm");
const SignUpForm = document.getElementById("SignUpForm");
const ProfileForm = document.getElementById("ProfileForm");

const SignInMessage = document.getElementById("SignInMessage");
const SignUpMessage = document.getElementById("SignUpMessage");
const ProfileMessage = document.getElementById("ProfileMessage");

const SignInButton = document.getElementById("SignInButton");
const SignUpButton = document.getElementById("SignUpButton");
const SaveProfileButton = document.getElementById("SaveProfileButton");
const CloseProfileSettings = document.getElementById("CloseProfileSettings");

const AuthenticatedMessage = document.getElementById("AuthenticatedMessage");

const ShowSignUp = document.getElementById("ShowSignUp");
const ShowSignIn = document.getElementById("ShowSignIn");

const ProfileUsername = document.getElementById("ProfileUsername");
const ProfileDisplayName = document.getElementById("ProfileDisplayName");

const ProfileAvatarFile = document.getElementById("ProfileAvatarFile");
const ProfileAvatarPreview = document.getElementById("ProfileAvatarPreview");

const AvatarCropModal = document.getElementById("AvatarCropModal");
const AvatarCropViewport = document.querySelector(".AvatarCropViewport");
const AvatarCropImage = document.querySelector(".AvatarCropImage");
const AvatarCropMask = document.querySelector(".AvatarCropMask");
const AvatarCropZoomOut = document.querySelector(".AvatarCropZoomOut");
const AvatarCropZoomIn = document.querySelector(".AvatarCropZoomIn");
const AvatarCropRotate = document.querySelector(".AvatarCropRotate");
const AvatarCropZoom = document.getElementById("AvatarCropZoom");
const AvatarCropClose = document.querySelector(".AvatarCropClose");
const AvatarCropCancel = document.querySelector(".AvatarCropCancel");
const AvatarCropSave = document.querySelector(".AvatarCropSave");

const MessagePageSize = 30;
const MaximumAvatarSize = 5 * 1024 * 1024;
const AvatarOutputSize = 160;

let SignUpInProgress = false;
let CurrentUser = null;
let CurrentProfile = null;
let CurrentReplyTo = null;
let IsSendingMessage = false;
let IsLoadingOlderMessages = false;
let HasMoreMessages = true;
let HasLoadedOlderMessages = false;
let ChatSession = 0;
let OldestLoadedSnapshot = null;
let InitialMessagesLoaded = false;
let ChatUnsubscribe = null;
let PresenceConnectedUnsubscribe = null;
let PresenceConnectionRef = null;
let PresenceUserId = null;
let PresenceInactivityTimeout = null;
let PresenceLastActiveWriteAt = 0;
let PresenceLastPointerMoveAt = 0;
let CurrentPresenceStatus = null;
let PresenceActivityListenersAttached = false;

let CurrentAvatarUrl = "";
let SelectedAvatarUrl = "";
let CropImage = null;
let CropImageUrl = null;
let CropSize = 0;
let CropZoom = 1;
let CropRotation = 0;
let CropOffsetX = 0;
let CropOffsetY = 0;
const CropPointers = new Map();

const MessagesById = new Map();
const MessageElements = new Map();
const ProfileCache = new Map();
const ProfileListeners = new Map();

function ShowView(View) {
    SignInView.hidden = View !== "SignIn";
    SignUpView.hidden = View !== "SignUp";
    AuthenticatedView.hidden = View !== "Authenticated";

    SignInMessage.textContent = "";
    SignUpMessage.textContent = "";
    SetProfileMessage("");

    window.scrollTo(0, 0);
    AuthContainer.scrollTop = 0;
}

function SetProfileMessage(Text, IsSuccess = false) {
    ProfileMessage.textContent = Text;
    ProfileMessage.classList.toggle("Success", IsSuccess);
}

function SetButtonState(Button, Disabled, Text) {
    Button.disabled = Disabled;
    Button.textContent = Text;
}

function GetAuthMessage(Code) {
    const Messages = {
        "auth/email-already-in-use": "This Email Address Is Already Registered.",
        "auth/invalid-email": "Please Enter A Valid Email Address.",
        "auth/invalid-credential": "The Email Or Password Is Incorrect.",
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

    return Messages[Code] || "Something Went Wrong. Please Try Again.";
}

function GetUsernameErrorMessage(Error) {
    if (Error.message === "UsernameTaken") {
        return "That Username Is Already Taken.";
    }

    if (Error.message === "UsernameReservationInvalid") {
        return "Your Username Reservation Could Not Be Verified.";
    }

    if (Error.message === "ProfileNotFound") {
        return "Your Profile Could Not Be Found.";
    }

    return "Unable To Save Your Profile. Please Try Again.";
}

function ValidateProfile(Username, DisplayName) {
    if (!/^[a-z0-9_]{3,20}$/.test(Username)) {
        return "Usernames Must Be 3 To 20 Characters And Contain Only Lowercase Letters, Numbers, And Underscores.";
    }

    if (DisplayName.length < 1 || DisplayName.length > 32) {
        return "Display Names Must Be Between 1 And 32 Characters.";
    }

    return null;
}

async function MigrateUserProfile(User) {
    const UserRef = doc(Db, "Users", User.uid);
    const ProfileRef = doc(Db, "Profiles", User.uid);

    await runTransaction(Db, async (Transaction) => {
        const UserSnapshot = await Transaction.get(UserRef);

        if (!UserSnapshot.exists()) {
            throw new Error("ProfileNotFound");
        }

        const UserData = UserSnapshot.data();
        const ProfileSnapshot = await Transaction.get(ProfileRef);

        const Username = (
            ProfileSnapshot.exists()
                ? ProfileSnapshot.data().Username
                : UserData.Username
        )?.toLowerCase();

        if (!Username) {
            throw new Error("ProfileNotFound");
        }

        const UsernameRef = doc(Db, "Usernames", Username);
        const UsernameSnapshot = await Transaction.get(UsernameRef);

        if (
            UsernameSnapshot.exists() &&
            UsernameSnapshot.data().Uid !== User.uid
        ) {
            throw new Error("UsernameReservationInvalid");
        }

        if (!ProfileSnapshot.exists()) {
            if (!UserData.DisplayName) {
                throw new Error("ProfileNotFound");
            }

            Transaction.set(ProfileRef, {
                Username: Username,
                DisplayName: UserData.DisplayName,
                AvatarUrl: UserData.AvatarUrl || "",
                CreatedAt: serverTimestamp(),
                UpdatedAt: serverTimestamp()
            });
        }

        if (!UsernameSnapshot.exists()) {
            Transaction.set(UsernameRef, {
                Uid: User.uid,
                Username: Username,
                CreatedAt: serverTimestamp()
            });
        }
    });
}

function GetProfileFallback(Uid) {
    return {
        Username: "Unknown",
        DisplayName: "Unknown User",
        AvatarUrl: "",
        Uid: Uid
    };
}

function EnsureProfileListener(Uid) {
    if (!Uid || ProfileListeners.has(Uid)) return;

    const ProfileRef = doc(Db, "Profiles", Uid);

    const Unsubscribe = onSnapshot(
        ProfileRef,
        (Snapshot) => {
            if (!Snapshot.exists()) {
                ProfileCache.set(Uid, GetProfileFallback(Uid));
            } else {
                ProfileCache.set(Uid, {
                    ...Snapshot.data(),
                    Uid: Uid
                });
            }

            UpdateMessageProfiles(Uid);
        },
        () => {
            if (!ProfileCache.has(Uid)) {
                ProfileCache.set(Uid, GetProfileFallback(Uid));
            }

            UpdateMessageProfiles(Uid);
        }
    );

    ProfileListeners.set(Uid, Unsubscribe);
}

function StopProfileListeners() {
    for (const Unsubscribe of ProfileListeners.values()) {
        Unsubscribe();
    }

    ProfileListeners.clear();
    ProfileCache.clear();
}

function UpdateMessageProfiles(Uid) {
    const Profile = ProfileCache.get(Uid);

    if (!Profile) return;

    const Elements = MessageList.querySelectorAll(
        `.MessageItem[data-uid="${CSS.escape(Uid)}"]`
    );

    for (const Element of Elements) {
        const Author = Element.querySelector(".MessageAuthor");
        const Username = Element.querySelector(".MessageUsername");
        const Avatar = Element.querySelector(".MessageAvatar");

        if (Author) {
            Author.textContent = Profile.DisplayName || Profile.Username || "Unknown User";
        }

        if (Username) {
            Username.textContent = Profile.Username
                ? `@${Profile.Username}`
                : "";
        }

        if (Avatar) {
            Avatar.onerror = () => {
                Avatar.hidden = true;
                Avatar.removeAttribute("src");
            };

            if (Profile.AvatarUrl) {
                Avatar.src = Profile.AvatarUrl;
                Avatar.hidden = false;
            } else {
                Avatar.hidden = true;
                Avatar.removeAttribute("src");
            }
        }
    }
}

function GetMessageTimestamp(Message) {
    if (Message.CreatedAt?.toMillis) {
        return Message.CreatedAt.toMillis();
    }

    return Number.MAX_SAFE_INTEGER;
}

function CompareMessages(FirstId, FirstMessage, SecondId, SecondMessage) {
    const TimestampDifference =
        GetMessageTimestamp(FirstMessage) -
        GetMessageTimestamp(SecondMessage);

    if (TimestampDifference !== 0) {
        return TimestampDifference;
    }

    return FirstId.localeCompare(SecondId);
}

function FormatMessageTimestamp(Message) {
    if (!Message.CreatedAt?.toDate) {
        return "Just Now";
    }

    return Message.CreatedAt.toDate().toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
    });
}

function GetMessagePreview(Message) {
    if (!Message || !Message.Content) {
        return "Message";
    }

    return Message.Content;
}

function UpdateReplyPreviews(MessageId) {
    const Elements = MessageList.querySelectorAll(
        `.MessageItem[data-reply-to="${CSS.escape(MessageId)}"]`
    );

    for (const Element of Elements) {
        const Preview = Element.querySelector(".MessageReply p");
        const Message = MessagesById.get(MessageId);

        if (Preview) {
            Preview.textContent = GetMessagePreview(Message);
        }
    }
}

function GetMessageElement(MessageId) {
    const Element = MessageTemplate.content.firstElementChild.cloneNode(true);

    Element.dataset.messageId = MessageId;

    return Element;
}

function UpdateMessageElement(MessageId, Element, Data) {
    Element.dataset.uid = Data.Uid || "";
    Element.dataset.replyTo = Data.ReplyTo || "";

    const Profile = ProfileCache.get(Data.Uid) || GetProfileFallback(Data.Uid);

    const Author = Element.querySelector(".MessageAuthor");
    const Username = Element.querySelector(".MessageUsername");
    const Avatar = Element.querySelector(".MessageAvatar");
    const Timestamp = Element.querySelector(".MessageTimestamp");
    const Edited = Element.querySelector(".MessageEdited");
    const Reply = Element.querySelector(".MessageReply");
    const ReplyText = Element.querySelector(".MessageReply p");
    const Content = Element.querySelector(".MessageContent");
    const EditButton = Element.querySelector('[data-action="edit"]');
    const DeleteButton = Element.querySelector('[data-action="delete"]');

    Author.textContent = Profile.DisplayName || Profile.Username || "Unknown User";
    Username.textContent = Profile.Username ? `@${Profile.Username}` : "";

    if (Avatar) {
        Avatar.onerror = () => {
            Avatar.hidden = true;
            Avatar.removeAttribute("src");
        };

        if (Profile.AvatarUrl) {
            Avatar.src = Profile.AvatarUrl;
            Avatar.hidden = false;
        } else {
            Avatar.hidden = true;
            Avatar.removeAttribute("src");
        }
    }

    Timestamp.textContent = FormatMessageTimestamp(Data);
    Edited.textContent = Data.UpdatedAt ? "(Edited)" : "";

    if (Data.ReplyTo) {
        Reply.hidden = false;
        ReplyText.textContent = GetMessagePreview(MessagesById.get(Data.ReplyTo));
    } else {
        Reply.hidden = true;
        ReplyText.textContent = "";
    }

    Content.textContent = Data.Content || "";

    const IsOwnMessage = CurrentUser && Data.Uid === CurrentUser.uid;

    EditButton.hidden = !IsOwnMessage;
    DeleteButton.hidden = !IsOwnMessage;
}

function InsertMessageElement(Element, Data) {
    const MessageId = Element.dataset.messageId;

    if (Element.parentElement) {
        Element.remove();
    }

    const Children = Array.from(MessageList.children).filter(
        (Child) => Child.classList.contains("MessageItem")
    );

    const BeforeElement = Children.find((Child) => {
        const ExistingId = Child.dataset.messageId;
        const ExistingMessage = MessagesById.get(ExistingId);

        if (!ExistingMessage) {
            return false;
        }

        return CompareMessages(
            ExistingId,
            ExistingMessage,
            MessageId,
            Data
        ) > 0;
    });

    if (BeforeElement) {
        MessageList.insertBefore(Element, BeforeElement);
    } else {
        MessageList.append(Element);
    }
}

function UpsertMessage(MessageId, Data) {
    const ExistingElement = MessageElements.get(MessageId);
    const Element = ExistingElement || GetMessageElement(MessageId);

    MessagesById.set(MessageId, Data);

    if (!ExistingElement) {
        MessageElements.set(MessageId, Element);
    }

    UpdateMessageElement(MessageId, Element, Data);
    InsertMessageElement(Element, Data);

    EnsureProfileListener(Data.Uid);

    if (Data.ReplyTo) {
        UpdateReplyPreviews(Data.ReplyTo);
    }

    UpdateReplyPreviews(MessageId);
}

function RemoveMessage(MessageId) {
    const Message = MessagesById.get(MessageId);
    const Element = MessageElements.get(MessageId);

    if (Element) {
        Element.remove();
    }

    MessageElements.delete(MessageId);
    MessagesById.delete(MessageId);

    UpdateReplyPreviews(MessageId);

    if (Message?.ReplyTo) {
        UpdateReplyPreviews(Message.ReplyTo);
    }
}

async function ConfirmMessageRemoval(MessageId) {
    try {
        const Snapshot = await getDoc(doc(Db, "Messages", MessageId));

        if (!Snapshot.exists()) {
            RemoveMessage(MessageId);
        }
    } catch (Error) {
        return;
    }
}

function SetPresenceStatus(Status) {
    if (
        !PresenceConnectionRef ||
        !CurrentUser ||
        PresenceUserId !== CurrentUser.uid ||
        CurrentPresenceStatus === Status
    ) {
        return;
    }

    CurrentPresenceStatus = Status;

    UpdateDatabaseValues(PresenceConnectionRef, {
        Status: Status,
        LastChanged: DatabaseServerTimestamp()
    }).catch(() => {
        CurrentPresenceStatus = null;
    });
}

function UpdateLastActive() {
    if (
        !CurrentUser ||
        !PresenceConnectionRef ||
        PresenceUserId !== CurrentUser.uid
    ) {
        return;
    }

    const Now = Date.now();

    if (Now - PresenceLastActiveWriteAt < 3000) {
        return;
    }

    PresenceLastActiveWriteAt = Now;

    UpdateDatabaseValues(PresenceConnectionRef, {
        LastActive: DatabaseServerTimestamp()
    }).catch(() => {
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

    if (document.hidden || !PresenceConnectionRef) {
        return;
    }

    PresenceInactivityTimeout = window.setTimeout(() => {
        SetPresenceStatus("Away");
        PresenceInactivityTimeout = null;
    }, 60000);
}

function HandleSiteActivity(Event) {
    if (!CurrentUser || document.hidden) {
        return;
    }

    if (Event?.type === "pointermove") {
        const Now = Date.now();

        if (Now - PresenceLastPointerMoveAt < 1500) {
            return;
        }

        PresenceLastPointerMoveAt = Now;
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

function AttachPresenceActivityListeners() {
    if (PresenceActivityListenersAttached) return;

    document.addEventListener("pointerdown", HandleSiteActivity, true);
    document.addEventListener("pointermove", HandleSiteActivity, true);
    document.addEventListener("keydown", HandleSiteActivity, true);
    document.addEventListener("click", HandleSiteActivity, true);
    document.addEventListener("scroll", HandleSiteActivity, true);
    document.addEventListener("wheel", HandleSiteActivity, true);
    document.addEventListener("touchstart", HandleSiteActivity, true);
    document.addEventListener("visibilitychange", HandleVisibilityChange);

    PresenceActivityListenersAttached = true;
}

function RemovePresenceActivityListeners() {
    if (!PresenceActivityListenersAttached) return;

    document.removeEventListener("pointerdown", HandleSiteActivity, true);
    document.removeEventListener("pointermove", HandleSiteActivity, true);
    document.removeEventListener("keydown", HandleSiteActivity, true);
    document.removeEventListener("click", HandleSiteActivity, true);
    document.removeEventListener("scroll", HandleSiteActivity, true);
    document.removeEventListener("wheel", HandleSiteActivity, true);
    document.removeEventListener("touchstart", HandleSiteActivity, true);
    document.removeEventListener("visibilitychange", HandleVisibilityChange);

    PresenceActivityListenersAttached = false;
}

function StartPresence(User) {
    if (PresenceUserId === User.uid && PresenceConnectedUnsubscribe) {
        return;
    }

    StopPresence();

    PresenceUserId = User.uid;
    AttachPresenceActivityListeners();

    const ConnectedRef = DatabaseRef(RealtimeDb, ".info/connected");

    PresenceConnectedUnsubscribe = OnDatabaseValue(
        ConnectedRef,
        async (Snapshot) => {
            if (Snapshot.val() !== true) {
                PresenceConnectionRef = null;
                CurrentPresenceStatus = null;
                ClearPresenceInactivityTimeout();
                return;
            }

            if (
                PresenceConnectionRef ||
                PresenceUserId !== User.uid ||
                CurrentUser?.uid !== User.uid
            ) {
                return;
            }

            const UserConnectionsRef = DatabaseRef(
                RealtimeDb,
                `Presence/${User.uid}`
            );

            const NewConnectionRef = DatabasePush(UserConnectionsRef);
            PresenceConnectionRef = NewConnectionRef;

            const InitialStatus = document.hidden ? "Away" : "Online";

            try {
                await onDisconnect(NewConnectionRef).remove();

                if (
                    PresenceUserId !== User.uid ||
                    CurrentUser?.uid !== User.uid ||
                    PresenceConnectionRef !== NewConnectionRef
                ) {
                    await RemoveDatabaseValue(NewConnectionRef).catch(() => {});
                    return;
                }

                await SetDatabaseValue(NewConnectionRef, {
                    Status: InitialStatus,
                    LastActive: DatabaseServerTimestamp(),
                    LastChanged: DatabaseServerTimestamp()
                });

                PresenceLastActiveWriteAt = Date.now();

                CurrentPresenceStatus = InitialStatus;

                if (InitialStatus === "Online") {
                    SchedulePresenceAway();
                }
            } catch (Error) {
                if (PresenceConnectionRef === NewConnectionRef) {
                    PresenceConnectionRef = null;
                    CurrentPresenceStatus = null;
                }
            }
        }
    );

    if (!document.hidden) {
        SchedulePresenceAway();
    }
}

function StopPresence() {
    if (PresenceConnectedUnsubscribe) {
        PresenceConnectedUnsubscribe();
        PresenceConnectedUnsubscribe = null;
    }

    ClearPresenceInactivityTimeout();
    RemovePresenceActivityListeners();

    const PreviousConnectionRef = PresenceConnectionRef;

    PresenceConnectionRef = null;
    PresenceUserId = null;
    CurrentPresenceStatus = null;
    PresenceLastActiveWriteAt = 0;
    PresenceLastPointerMoveAt = 0;

    if (PreviousConnectionRef) {
        RemoveDatabaseValue(PreviousConnectionRef).catch(() => {});
    }
}

function SetAvatarPreview(Url) {
    ProfileAvatarPreview.onerror = () => {
        ProfileAvatarPreview.hidden = true;
        ProfileAvatarPreview.removeAttribute("src");
    };

    if (Url) {
        ProfileAvatarPreview.src = Url;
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
    const Scale = GetCropScale();
    const IsSideways = CropRotation % 180 !== 0;
    const Width = (IsSideways ? CropImage.naturalHeight : CropImage.naturalWidth) * Scale;
    const Height = (IsSideways ? CropImage.naturalWidth : CropImage.naturalHeight) * Scale;
    const LimitX = Math.max(0, (Width - CropSize) / 2);
    const LimitY = Math.max(0, (Height - CropSize) / 2);

    CropOffsetX = Math.min(LimitX, Math.max(-LimitX, CropOffsetX));
    CropOffsetY = Math.min(LimitY, Math.max(-LimitY, CropOffsetY));
}

function RenderCropImage() {
    if (!CropImage) return;

    const Size = AvatarCropMask.offsetWidth;

    if (!Size) return;

    if (CropSize) {
        CropOffsetX *= Size / CropSize;
        CropOffsetY *= Size / CropSize;
    }

    CropSize = Size;
    ClampCropPosition();

    AvatarCropImage.style.transform =
        `translate(-50%, -50%) translate(${CropOffsetX}px, ${CropOffsetY}px) ` +
        `rotate(${CropRotation}deg) scale(${GetCropScale()})`;
}

function SetCropZoom(Zoom, PointX = 0, PointY = 0) {
    if (!CropImage) return;

    const NewZoom = Math.min(
        Number(AvatarCropZoom.max),
        Math.max(Number(AvatarCropZoom.min), Zoom)
    );
    const Ratio = NewZoom / CropZoom;

    CropOffsetX = PointX + (CropOffsetX - PointX) * Ratio;
    CropOffsetY = PointY + (CropOffsetY - PointY) * Ratio;
    CropZoom = NewZoom;
    AvatarCropZoom.value = String(NewZoom);

    RenderCropImage();
}

function MoveCrop(DistanceX, DistanceY) {
    CropOffsetX += DistanceX;
    CropOffsetY += DistanceY;

    RenderCropImage();
}

function RotateCrop() {
    if (!CropImage) return;

    CropRotation = (CropRotation + 90) % 360;
    [CropOffsetX, CropOffsetY] = [-CropOffsetY, CropOffsetX];

    RenderCropImage();
}

function GetCropPoint(ClientX, ClientY) {
    const Bounds = AvatarCropViewport.getBoundingClientRect();

    return {
        X: ClientX - Bounds.left - Bounds.width / 2,
        Y: ClientY - Bounds.top - Bounds.height / 2
    };
}

function GetCropGesture() {
    const [First, Second = First] = Array.from(CropPointers.values());

    return {
        X: (First.X + Second.X) / 2,
        Y: (First.Y + Second.Y) / 2,
        Distance: Math.hypot(Second.X - First.X, Second.Y - First.Y)
    };
}

function HandleCropPointerDown(Event) {
    if (!CropImage || Event.button !== 0 || CropPointers.size >= 2) return;

    Event.preventDefault();

    AvatarCropViewport.setPointerCapture(Event.pointerId);
    CropPointers.set(Event.pointerId, { X: Event.clientX, Y: Event.clientY });
    AvatarCropViewport.classList.add("Dragging");
}

function HandleCropPointerMove(Event) {
    if (!CropPointers.has(Event.pointerId)) return;

    const Before = GetCropGesture();

    CropPointers.set(Event.pointerId, { X: Event.clientX, Y: Event.clientY });

    const After = GetCropGesture();

    MoveCrop(After.X - Before.X, After.Y - Before.Y);

    if (Before.Distance && After.Distance) {
        const Point = GetCropPoint(After.X, After.Y);

        SetCropZoom(CropZoom * (After.Distance / Before.Distance), Point.X, Point.Y);
    }
}

function HandleCropPointerEnd(Event) {
    CropPointers.delete(Event.pointerId);

    if (!CropPointers.size) {
        AvatarCropViewport.classList.remove("Dragging");
    }
}

function HandleCropWheel(Event) {
    Event.preventDefault();

    const Delta = Event.deltaMode === 1 ? Event.deltaY * 16 : Event.deltaY;
    const Point = GetCropPoint(Event.clientX, Event.clientY);

    SetCropZoom(CropZoom * Math.exp(-Delta * 0.0015), Point.X, Point.Y);
}

function HandleCropKey(Event) {
    if (!CropImage) return;

    const Step = Event.shiftKey ? 32 : 8;
    const Actions = {
        ArrowLeft: () => MoveCrop(-Step, 0),
        ArrowRight: () => MoveCrop(Step, 0),
        ArrowUp: () => MoveCrop(0, -Step),
        ArrowDown: () => MoveCrop(0, Step),
        "+": () => SetCropZoom(CropZoom * 1.1),
        "=": () => SetCropZoom(CropZoom * 1.1),
        "-": () => SetCropZoom(CropZoom / 1.1)
    };

    if (Actions[Event.key]) {
        Event.preventDefault();
        Actions[Event.key]();
    }
}

function OpenAvatarCrop(ImageFile) {
    CloseAvatarCrop();

    const ImageUrl = URL.createObjectURL(ImageFile);
    const LoadingImage = new Image();

    CropImageUrl = ImageUrl;

    LoadingImage.onload = () => {
        if (CropImageUrl !== ImageUrl) return;

        AvatarCropModal.hidden = false;

        if (!AvatarCropMask.offsetWidth) {
            CloseAvatarCrop();
            ProfileAvatarFile.value = "";
            SetProfileMessage("Unable To Open The Image Editor.");
            return;
        }

        CropImage = LoadingImage;
        CropSize = 0;
        CropZoom = 1;
        CropRotation = 0;
        CropOffsetX = 0;
        CropOffsetY = 0;

        AvatarCropZoom.value = "1";
        AvatarCropImage.style.width = `${CropImage.naturalWidth}px`;
        AvatarCropImage.style.height = `${CropImage.naturalHeight}px`;
        AvatarCropImage.src = ImageUrl;
        AvatarCropImage.hidden = false;

        RenderCropImage();
    };

    LoadingImage.onerror = () => {
        if (CropImageUrl !== ImageUrl) return;

        CloseAvatarCrop();
        ProfileAvatarFile.value = "";
        SetProfileMessage("Unable To Read This Image.");
    };

    LoadingImage.src = ImageUrl;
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

function ResetProfileForm() {
    ProfileUsername.value = CurrentProfile?.Username || "";
    ProfileDisplayName.value = CurrentProfile?.DisplayName || "";

    SelectedAvatarUrl = "";
    ProfileAvatarFile.value = "";

    CloseAvatarCrop();
    SetAvatarPreview(CurrentAvatarUrl);
}

function HandleAvatarFileSelection() {
    const File = ProfileAvatarFile.files?.[0];

    SetProfileMessage("");

    if (!File) return;

    const AllowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif"
    ];

    if (!AllowedTypes.includes(File.type)) {
        ProfileAvatarFile.value = "";
        SetProfileMessage("Please Select A JPG, PNG, WebP, Or GIF Image.");
        return;
    }

    if (File.size > MaximumAvatarSize) {
        ProfileAvatarFile.value = "";
        SetProfileMessage("Your Image Cannot Exceed 5 MB.");
        return;
    }

    if (File.size === 0) {
        ProfileAvatarFile.value = "";
        SetProfileMessage("This Image Is Empty.");
        return;
    }

    OpenAvatarCrop(File);
}

function CreateCroppedAvatar() {
    if (!CropImage || !CropSize) {
        throw new Error("AvatarCropUnavailable");
    }

    const Canvas = document.createElement("canvas");
    const Context = Canvas.getContext("2d");

    if (!Context) {
        throw new Error("AvatarCropUnavailable");
    }

    Canvas.width = AvatarOutputSize;
    Canvas.height = AvatarOutputSize;

    Context.imageSmoothingQuality = "high";
    Context.fillRect(0, 0, AvatarOutputSize, AvatarOutputSize);

    Context.translate(AvatarOutputSize / 2, AvatarOutputSize / 2);
    Context.scale(AvatarOutputSize / CropSize, AvatarOutputSize / CropSize);
    Context.translate(CropOffsetX, CropOffsetY);
    Context.rotate((CropRotation * Math.PI) / 180);
    Context.scale(GetCropScale(), GetCropScale());
    Context.drawImage(CropImage, -CropImage.naturalWidth / 2, -CropImage.naturalHeight / 2);

    return Canvas.toDataURL("image/jpeg", 0.85);
}

function SaveCroppedAvatar() {
    if (!CropImage) return;

    try {
        SelectedAvatarUrl = CreateCroppedAvatar();

        SetAvatarPreview(SelectedAvatarUrl);
        ProfileAvatarFile.value = "";
        CloseAvatarCrop();
    } catch (Error) {
        CancelAvatarCrop();
        SetProfileMessage("Unable To Process This Image. Please Try Again.");
    }
}

function UpdateChatStatus(Text) {
    ChatStatus.textContent = Text;
    ChatStatus.hidden = !Text;
}

function StartChat() {
    StopChat();

    UpdateChatStatus("Loading Messages...");

    const MessagesQuery = query(
        collection(Db, "Messages"),
        orderBy("CreatedAt", "desc"),
        limit(MessagePageSize)
    );

    ChatUnsubscribe = onSnapshot(
        MessagesQuery,
        (Snapshot) => {
            const WasNearBottom =
                MessageList.scrollHeight -
                MessageList.scrollTop -
                MessageList.clientHeight < 100;

            const Documents = Snapshot.docs;

            if (!HasLoadedOlderMessages) {
                OldestLoadedSnapshot = Documents[Documents.length - 1] || null;
                HasMoreMessages = Documents.length === MessagePageSize;
            }

            for (const Change of Snapshot.docChanges()) {
                const MessageId = Change.doc.id;

                if (
                    Change.type === "added" ||
                    Change.type === "modified"
                ) {
                    UpsertMessage(MessageId, Change.doc.data());
                }

                if (Change.type === "removed") {
                    ConfirmMessageRemoval(MessageId);
                }
            }

            if (!MessagesById.size) {
                UpdateChatStatus("No Messages Yet. Start The Conversation.");
            } else {
                UpdateChatStatus("");
            }

            if (!InitialMessagesLoaded) {
                InitialMessagesLoaded = true;
                MessageList.scrollTop = MessageList.scrollHeight;
            } else if (WasNearBottom) {
                MessageList.scrollTop = MessageList.scrollHeight;
            }
        },
        (Error) => {
            UpdateChatStatus(`Unable To Load Messages: ${Error.code || Error.message}`);
        }
    );
}

function StopChat() {
    ChatSession += 1;

    if (ChatUnsubscribe) {
        ChatUnsubscribe();
        ChatUnsubscribe = null;
    }

    StopProfileListeners();

    MessagesById.clear();
    MessageElements.clear();

    MessageList.replaceChildren(ChatStatus, MessageTemplate);

    InitialMessagesLoaded = false;
    OldestLoadedSnapshot = null;
    HasMoreMessages = true;
    HasLoadedOlderMessages = false;
    IsLoadingOlderMessages = false;
}

async function LoadOlderMessages() {
    if (
        IsLoadingOlderMessages ||
        !HasMoreMessages ||
        !OldestLoadedSnapshot ||
        !CurrentUser
    ) {
        return;
    }

    IsLoadingOlderMessages = true;

    const Session = ChatSession;
    const PreviousHeight = MessageList.scrollHeight;
    const PreviousTop = MessageList.scrollTop;

    try {
        const OlderQuery = query(
            collection(Db, "Messages"),
            orderBy("CreatedAt", "desc"),
            startAfter(OldestLoadedSnapshot),
            limit(MessagePageSize)
        );

        const Snapshot = await getDocs(OlderQuery);

        if (Session !== ChatSession) return;

        if (!Snapshot.docs.length) {
            HasMoreMessages = false;
            return;
        }

        HasLoadedOlderMessages = true;
        OldestLoadedSnapshot = Snapshot.docs[Snapshot.docs.length - 1];
        HasMoreMessages = Snapshot.docs.length === MessagePageSize;

        for (const Document of Snapshot.docs) {
            UpsertMessage(Document.id, Document.data());
        }

        MessageList.scrollTop =
            PreviousTop + (MessageList.scrollHeight - PreviousHeight);
    } catch (Error) {
        UpdateChatStatus(`Unable To Load Older Messages: ${Error.code || Error.message}`);
    } finally {
        if (Session === ChatSession) {
            IsLoadingOlderMessages = false;
        }
    }
}

function SetReply(MessageId) {
    const Message = MessagesById.get(MessageId);

    if (!Message) return;

    CurrentReplyTo = MessageId;
    ReplyPreviewText.textContent = GetMessagePreview(Message);
    ReplyPreview.hidden = false;
    MessageInput.focus();
}

function ClearReply() {
    CurrentReplyTo = null;
    ReplyPreview.hidden = true;
    ReplyPreviewText.textContent = "";
}

async function SendMessage(Event) {
    Event.preventDefault();

    if (!CurrentUser || IsSendingMessage) return;

    const Content = MessageInput.value.trim();

    if (!Content) return;

    if (Content.length > 10000) {
        UpdateChatStatus("Messages Cannot Exceed 10,000 Characters.");
        return;
    }

    IsSendingMessage = true;
    SetButtonState(SendMessageButton, true, "Sending...");

    try {
        await addDoc(collection(Db, "Messages"), {
            Uid: CurrentUser.uid,
            Content: Content,
            Type: "Text",
            Attachments: [],
            CreatedAt: serverTimestamp(),
            UpdatedAt: null,
            ReplyTo: CurrentReplyTo
        });

        if (MessageInput.value.trim() === Content) {
            MessageInput.value = "";
            MessageInput.style.height = "40px";
        }

        ClearReply();
        UpdateChatStatus("");
    } catch (Error) {
        UpdateChatStatus(
            `Unable To Send Message: ${Error.code || Error.message}`
        );
    } finally {
        IsSendingMessage = false;
        SetButtonState(SendMessageButton, false, "Send");
    }
}

async function EditMessage(MessageId) {
    const Message = MessagesById.get(MessageId);

    if (!Message || Message.Uid !== CurrentUser?.uid) {
        return;
    }

    const NewContent = window.prompt(
        "Edit Your Message",
        Message.Content || ""
    );

    if (NewContent === null) return;

    const Content = NewContent.trim();

    if (!Content) {
        UpdateChatStatus("A Message Cannot Be Empty.");
        return;
    }

    if (Content.length > 10000) {
        UpdateChatStatus("Messages Cannot Exceed 10,000 Characters.");
        return;
    }

    try {
        await updateDoc(doc(Db, "Messages", MessageId), {
            Content: Content,
            UpdatedAt: serverTimestamp()
        });
    } catch (Error) {
        UpdateChatStatus(`Unable To Edit Message: ${Error.code || Error.message}`);
    }
}

async function DeleteMessage(MessageId) {
    const Message = MessagesById.get(MessageId);

    if (!Message || Message.Uid !== CurrentUser?.uid) {
        return;
    }

    if (!window.confirm("Permanently Delete This Message?")) {
        return;
    }

    try {
        await deleteDoc(doc(Db, "Messages", MessageId));

        RemoveMessage(MessageId);
        UpdateChatStatus("");
    } catch (Error) {
        UpdateChatStatus(`Unable To Delete Message: ${Error.code || Error.message}`);
    }
}

function SetChatAvailable(Available) {
    ProfileSettingsButton.disabled = !Available;
    MessageInput.disabled = !Available;
    SendMessageButton.disabled = !Available;
}

async function LoadAuthenticatedUser(User) {
    if (PresenceUserId && PresenceUserId !== User.uid) {
        StopPresence();
    }

    CurrentUser = User;

    try {
        await MigrateUserProfile(User);

        const UserRef = doc(Db, "Users", User.uid);
        const ProfileRef = doc(Db, "Profiles", User.uid);

        const [UserSnapshot, ProfileSnapshot] = await Promise.all([
            getDoc(UserRef),
            getDoc(ProfileRef)
        ]);

        if (Auth.currentUser?.uid !== User.uid) return;

        if (!UserSnapshot.exists() || !ProfileSnapshot.exists()) {
            throw new Error("ProfileNotFound");
        }

        const ProfileData = ProfileSnapshot.data();

        CurrentProfile = ProfileData;
        CurrentAvatarUrl = ProfileData.AvatarUrl || "";
        ResetProfileForm();

        AuthenticatedMessage.textContent = `Signed In As @${ProfileData.Username}`;

        AuthContainer.hidden = true;
        ChatContainer.hidden = false;
        SetChatAvailable(true);

        StartChat();

        ProfileCache.set(User.uid, {
            ...ProfileData,
            Uid: User.uid
        });

        StartPresence(User);
    } catch (Failure) {
        if (Auth.currentUser?.uid !== User.uid) return;

        StopPresence();
        StopChat();

        AuthContainer.hidden = true;
        ChatContainer.hidden = false;
        SetChatAvailable(false);

        UpdateChatStatus(
            Failure.message === "ProfileNotFound"
                ? "Your Profile Could Not Be Found."
                : "Unable To Load Your Account. Please Refresh The Page Or Sign Out."
        );
    }
}

ShowSignUp.addEventListener("click", () => {
    ShowView("SignUp");
});

ShowSignIn.addEventListener("click", () => {
    ShowView("SignIn");
});

ProfileSettingsButton.addEventListener("click", () => {
    ResetProfileForm();
    ShowView("Authenticated");
    AuthContainer.hidden = false;
});

CloseProfileSettings.addEventListener("click", () => {
    ResetProfileForm();
    AuthContainer.hidden = true;
    ChatContainer.hidden = false;
});

ProfileAvatarFile.addEventListener("change", HandleAvatarFileSelection);

let CropBackdropPressed = false;

AvatarCropZoom.addEventListener("input", () => SetCropZoom(Number(AvatarCropZoom.value)));
AvatarCropZoomOut.addEventListener("click", () => SetCropZoom(CropZoom / 1.2));
AvatarCropZoomIn.addEventListener("click", () => SetCropZoom(CropZoom * 1.2));
AvatarCropRotate.addEventListener("click", RotateCrop);

AvatarCropSave.addEventListener("click", SaveCroppedAvatar);

AvatarCropCancel.addEventListener("click", CancelAvatarCrop);

AvatarCropClose.addEventListener("click", CancelAvatarCrop);

window.addEventListener("resize", () => {
    if (!AvatarCropModal.hidden) {
        RenderCropImage();
    }
});

document.addEventListener("keydown", (Event) => {
    if (Event.key === "Escape" && !AvatarCropModal.hidden) {
        CancelAvatarCrop();
    }
});

AvatarCropModal.addEventListener("pointerdown", (Event) => {
    CropBackdropPressed = Event.target === AvatarCropModal;
});

AvatarCropModal.addEventListener("click", (Event) => {
    if (CropBackdropPressed && Event.target === AvatarCropModal) {
        CancelAvatarCrop();
    }
});

AvatarCropViewport.addEventListener("pointerdown", HandleCropPointerDown);
AvatarCropViewport.addEventListener("pointermove", HandleCropPointerMove);
AvatarCropViewport.addEventListener("pointerup", HandleCropPointerEnd);
AvatarCropViewport.addEventListener("pointercancel", HandleCropPointerEnd);
AvatarCropViewport.addEventListener("lostpointercapture", HandleCropPointerEnd);
AvatarCropViewport.addEventListener("wheel", HandleCropWheel, { passive: false });
AvatarCropViewport.addEventListener("keydown", HandleCropKey);

SignUpForm.addEventListener("submit", async (Event) => {
    Event.preventDefault();

    const Username = document.getElementById("SignUpUsername").value.trim().toLowerCase();
    const DisplayName = document.getElementById("SignUpDisplayName").value.trim();
    const Email = document.getElementById("SignUpEmail").value.trim();
    const Password = document.getElementById("SignUpPassword").value;
    const ConfirmPassword = document.getElementById("ConfirmPassword").value;

    SignUpMessage.textContent = "";

    if (!/^[a-z0-9_]{3,20}$/.test(Username)) {
        SignUpMessage.textContent = "Usernames Must Be 3 To 20 Characters And Contain Only Lowercase Letters, Numbers, And Underscores.";
        return;
    }

    if (DisplayName.length < 1 || DisplayName.length > 32) {
        SignUpMessage.textContent = "Please Enter A Display Name Between 1 And 32 Characters.";
        return;
    }

    if (Password.length < 8) {
        SignUpMessage.textContent = "Your Password Must Contain At Least 8 Characters.";
        return;
    }

    if (Password !== ConfirmPassword) {
        SignUpMessage.textContent = "Your Passwords Do Not Match.";
        return;
    }

    SignUpInProgress = true;
    SetButtonState(SignUpButton, true, "Creating Account...");

    let UserCredential = null;
    let ProfileCreated = false;

    try {
        UserCredential = await createUserWithEmailAndPassword(Auth, Email, Password);

        const User = UserCredential.user;

        const UserRef = doc(Db, "Users", User.uid);
        const ProfileRef = doc(Db, "Profiles", User.uid);
        const UsernameRef = doc(Db, "Usernames", Username);

        await runTransaction(Db, async (Transaction) => {
            const UsernameSnapshot = await Transaction.get(UsernameRef);

            if (UsernameSnapshot.exists()) {
                throw new Error("UsernameTaken");
            }

            Transaction.set(UserRef, {
                Email: User.email,
                CreatedAt: serverTimestamp()
            });

            Transaction.set(ProfileRef, {
                Username: Username,
                DisplayName: DisplayName,
                AvatarUrl: "",
                CreatedAt: serverTimestamp(),
                UpdatedAt: serverTimestamp()
            });

            Transaction.set(UsernameRef, {
                Uid: User.uid,
                Username: Username,
                CreatedAt: serverTimestamp()
            });
        });

        ProfileCreated = true;

        await LoadAuthenticatedUser(User);

        SignUpForm.reset();
    } catch (Error) {
        if (UserCredential && !ProfileCreated) {
            try {
                await deleteUser(UserCredential.user);
            } catch (DeleteError) {
                SignUpMessage.textContent = "Account Cleanup Could Not Be Completed. Please Contact Support.";
                return;
            }
        }

        if (Error.message === "UsernameTaken") {
            SignUpMessage.textContent = "That Username Is Already Taken.";
        } else {
            SignUpMessage.textContent = GetAuthMessage(Error.code);
        }
    } finally {
        SignUpInProgress = false;
        SetButtonState(SignUpButton, false, "Create Account");
    }
});

SignInForm.addEventListener("submit", async (Event) => {
    Event.preventDefault();

    const Email = document.getElementById("SignInEmail").value.trim();
    const Password = document.getElementById("SignInPassword").value;

    SignInMessage.textContent = "";

    SetButtonState(SignInButton, true, "Signing In...");

    try {
        await signInWithEmailAndPassword(Auth, Email, Password);
        SignInForm.reset();
    } catch (Error) {
        if (
            Error.code === "auth/user-not-found" ||
            Error.code === "auth/wrong-password" ||
            Error.code === "auth/invalid-credential"
        ) {
            SignInMessage.textContent = "The Email Or Password Is Incorrect.";
        } else {
            SignInMessage.textContent = GetAuthMessage(Error.code);
        }
    } finally {
        SetButtonState(SignInButton, false, "Sign In");
    }
});

ProfileForm.addEventListener("submit", async (Event) => {
    Event.preventDefault();

    if (!CurrentUser) {
        SetProfileMessage("Please Sign In Again.");
        return;
    }

    const Username = ProfileUsername.value.trim().toLowerCase();
    const DisplayName = ProfileDisplayName.value.trim();

    SetProfileMessage("");

    const ValidationMessage = ValidateProfile(Username, DisplayName);

    if (ValidationMessage) {
        SetProfileMessage(ValidationMessage);
        return;
    }

    SetButtonState(SaveProfileButton, true, "Saving Changes...");

    try {
        const User = CurrentUser;
        const ProfileRef = doc(Db, "Profiles", User.uid);

        const UpdatedAvatarUrl = SelectedAvatarUrl || CurrentAvatarUrl;

        await runTransaction(Db, async (Transaction) => {
            const ProfileSnapshot = await Transaction.get(ProfileRef);

            if (!ProfileSnapshot.exists()) {
                throw new Error("ProfileNotFound");
            }

            const PreviousUsername = ProfileSnapshot.data().Username.toLowerCase();

            const PreviousUsernameRef = doc(Db, "Usernames", PreviousUsername);
            const NewUsernameRef = doc(Db, "Usernames", Username);

            const PreviousUsernameSnapshot = await Transaction.get(PreviousUsernameRef);

            let NewUsernameSnapshot = PreviousUsernameSnapshot;

            if (Username !== PreviousUsername) {
                NewUsernameSnapshot = await Transaction.get(NewUsernameRef);
            }

            if (
                !PreviousUsernameSnapshot.exists() ||
                PreviousUsernameSnapshot.data().Uid !== User.uid
            ) {
                throw new Error("UsernameReservationInvalid");
            }

            if (
                Username !== PreviousUsername &&
                NewUsernameSnapshot.exists()
            ) {
                throw new Error("UsernameTaken");
            }

            if (Username !== PreviousUsername) {
                Transaction.delete(PreviousUsernameRef);

                Transaction.set(NewUsernameRef, {
                    Uid: User.uid,
                    Username: Username,
                    CreatedAt: serverTimestamp()
                });
            }

            Transaction.update(ProfileRef, {
                Username: Username,
                DisplayName: DisplayName,
                AvatarUrl: UpdatedAvatarUrl,
                UpdatedAt: serverTimestamp()
            });
        });

        const ExistingProfile = ProfileCache.get(User.uid) || {};

        const UpdatedProfile = {
            ...ExistingProfile,
            Username: Username,
            DisplayName: DisplayName,
            AvatarUrl: UpdatedAvatarUrl,
            Uid: User.uid
        };

        CurrentAvatarUrl = UpdatedAvatarUrl;
        SelectedAvatarUrl = "";
        ProfileAvatarFile.value = "";

        SetAvatarPreview(CurrentAvatarUrl);

        CurrentProfile = UpdatedProfile;
        ProfileCache.set(User.uid, UpdatedProfile);
        UpdateMessageProfiles(User.uid);

        AuthenticatedMessage.textContent = `Signed In As @${Username}`;
        SetProfileMessage("Your Profile Has Been Updated.", true);
    } catch (Error) {
        SetProfileMessage(GetUsernameErrorMessage(Error));
    } finally {
        SetButtonState(SaveProfileButton, false, "Save Changes");
    }
});

async function SignOutUser() {
    SetButtonState(ChatSignOutButton, true, "Signing Out...");

    try {
        StopPresence();
        await signOut(Auth);
    } catch (Error) {
        UpdateChatStatus(`Unable To Sign Out: ${Error.code || Error.message}`);

        if (CurrentUser && !MessageInput.disabled) {
            StartPresence(CurrentUser);
        }
    } finally {
        SetButtonState(ChatSignOutButton, false, "Sign Out");
    }
}

ChatSignOutButton.addEventListener("click", SignOutUser);

ChatComposer.addEventListener("submit", SendMessage);

MessageInput.addEventListener("input", () => {
    MessageInput.style.height = "40px";
    MessageInput.style.height = `${Math.min(MessageInput.scrollHeight, 160)}px`;
});

MessageInput.addEventListener("keydown", (Event) => {
    if (Event.key === "Enter" && !Event.shiftKey && !Event.isComposing) {
        Event.preventDefault();
        ChatComposer.requestSubmit();
    }
});

CancelReplyButton.addEventListener("click", ClearReply);

MessageList.addEventListener("scroll", () => {
    if (MessageList.scrollTop < 100) {
        LoadOlderMessages();
    }
});

MessageList.addEventListener("click", (Event) => {
    const Button = Event.target.closest("button[data-action]");

    if (!Button) return;

    const MessageElement = Button.closest(".MessageItem");

    if (!MessageElement) return;

    const MessageId = MessageElement.dataset.messageId;
    const Action = Button.dataset.action;

    if (Action === "reply") {
        SetReply(MessageId);
    }

    if (Action === "edit") {
        EditMessage(MessageId);
    }

    if (Action === "delete") {
        DeleteMessage(MessageId);
    }
});

onAuthStateChanged(Auth, async (User) => {
    if (SignUpInProgress) {
        return;
    }

    if (User) {
        await LoadAuthenticatedUser(User);
    } else {
        StopPresence();
        StopChat();

        CurrentUser = null;
        CurrentProfile = null;
        CurrentAvatarUrl = "";
        ResetProfileForm();

        MessageInput.value = "";
        MessageInput.style.height = "40px";

        ClearReply();

        ChatContainer.hidden = true;

        ShowView("SignIn");
        AuthContainer.hidden = false;
    }
});