import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import {
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
    getFirestore
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

var FirebaseConfig = {
    apiKey: "AIzaSyArnOQVJSyA_AgWcMpSr8rmxxmt3yK4RfA",
    authDomain: "aurora-fc20f.firebaseapp.com",
    databaseURL: "https://aurora-fc20f-default-rtdb.firebaseio.com",
    projectId: "aurora-fc20f",
    storageBucket: "aurora-fc20f.firebasestorage.app",
    messagingSenderId: "131512476027",
    appId: "1:131512476027:web:891e100564368b448d1dde"
};

var FirebaseApp = initializeApp(FirebaseConfig);

var Auth = getAuth(FirebaseApp);
var RealtimeDb = getDatabase(FirebaseApp);
var Db;

try {
    Db = initializeFirestore(FirebaseApp, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
} catch (error) {
    Db = getFirestore(FirebaseApp);
}

export { Auth, Db, RealtimeDb };
