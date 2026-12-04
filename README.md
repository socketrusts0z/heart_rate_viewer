# Live Heart Rate

A small GitHub Pages dashboard that reads the latest heart-rate value from the Google Sheet and refreshes every two minutes. It shows the latest reading and a short trend from recent rows.

## Data source

The page reads the \`SHRT\` column from the \`Form Responses 1\` tab in the \`Hourly Heart Rate\` sheet. It requests the latest 24 rows directly from Google's read-only Visualization endpoint; readings are not copied into this repository.

The sheet currently allows anyone with the link to view it. The dashboard is public too, so visitors can see the readings it displays. To change the source, update \`SHEET_ID\`, \`SHEET_GID\`, and the selected columns in \`dashboard.js\`.

## GitHub Pages

In the repository settings, enable Pages from the \`main\` branch and the root folder. The page is plain HTML, CSS, and JavaScript, so no build step is needed.
