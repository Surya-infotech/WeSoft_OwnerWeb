/* global importScripts, firebase, clients */
// Firebase Cloud Messaging Service Worker for SavoryOps Owner Panel
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyDwK5CJM5X5MwRWSpTTFjBoq5O6YuYGUYo",
  authDomain: "savoryops-notification.firebaseapp.com",
  projectId: "savoryops-notification",
  storageBucket: "savoryops-notification.firebasestorage.app",
  messagingSenderId: "166494710636",
  appId: "1:166494710636:web:dceb6ddbdbb326daf1e149"
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle background messages
// Note: If FCM payload has a 'notification' object, Firebase SDK automatically displays it.
// We only call showNotification manually if it is a data-only payload to prevent duplicates.
messaging.onBackgroundMessage((payload) => {
  if (!payload.notification) {
    const notificationTitle = payload.data?.title || "SavoryOps Notification";
    const notificationOptions = {
      body: payload.data?.body || "",
      icon: payload.data?.icon || "/logo.png",
      badge: "/logo.png",
      tag: payload.data?.tag || payload.data?.type || "savoryops_notification",
      data: payload.data || {},
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
  }
});

// Handle notification click to navigate to the target URL
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});