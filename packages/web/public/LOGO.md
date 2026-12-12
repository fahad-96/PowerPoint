# Adding your shop logo

1. Copy a PNG or JPEG logo (under 3 MB) into this folder as `logo.png` or `logo.jpg`.
2. Open **Settings → Shop Details** in the application.
3. Set **Logo URL** to `/logo.png` (or `/logo.jpg`) and save.
4. The logo appears in the application header and generated PDF invoices. Invalid images fall back to the lightning icon/monogram.
5. When running Docker, rebuild the frontend after adding or replacing the file:

```powershell
docker compose up -d --build frontend
```

For a production deployment, include the image in source control or copy it to a persistent public URL. PNG is recommended for transparent backgrounds; PDF generation supports PNG and JPEG, not SVG.
