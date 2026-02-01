# Upwork Proposal Generator (Browser Extension)

Chrome/Edge extension (Manifest V3) that:

- Extracts **job title + description** from an Upwork job page
- Sends it to **GPT** (OpenAI API)
- Returns a proposal you can **copy** into Upwork

## Install (Load unpacked)

1. Open Chrome/Edge.
2. Go to `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked**
5. Select this folder:
   - `ProporsalGeneratorExtension/`

## Setup

1. Click the extension icon → **Settings**
2. Paste your **OpenAI API key**
3. (Optional) Fill **Profile / skills** and **Extra instructions**

## Use

1. Open an Upwork job post in your browser
2. Click the extension icon
3. Click **Generate proposal**
4. Click **Copy**
5. Or click **Download .docx** to save it as a Word file

## Notes / safety

- This extension stores your API key in `chrome.storage` on your device.
- Don’t paste sensitive secrets into “Profile / skills”.
- Upwork UI/DOM can change; if extraction stops working, we can update the selectors in:
  - `src/content/upwork_extract.js`
- Logo lives at:
  - `src/assets/logo.svg` (replace with your own SVG if you want)

