# Power Point mobile

Expo/React Native scaffold connected to the same backend as the web application.

```sh
cp .env.example .env
npm run start --workspace packages/mobile
```

For a physical phone, replace the API host with the development machine's LAN IP. The backend must listen on that interface and the phone must be on the same network. Android Emulator can use `http://10.0.2.2:4000/api`; iOS Simulator can use `http://localhost:4000/api`.

The scaffold includes encrypted session storage with Expo SecureStore, session restoration, login, shop identity, and sign-out. Native billing workflows can reuse the web API contracts.
