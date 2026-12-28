# Install the simulator

You can use the simulator [online](https://arduino-robotics-simulator-lab.vercel.app) with no installation. Install your own copy to work with no internet, or to send a sketch to a real Uno with one click.

## 1. Install the tools

| Tool | Why | Where |
|---|---|---|
| **Node.js 24** or later | It runs the app | [nodejs.org](https://nodejs.org) |
| **Google Chrome** | It shows the app | [google.com/chrome](https://www.google.com/chrome) |
| **Git** (optional) | It gets the project and its updates | [git-scm.com](https://git-scm.com/downloads) |

You also need 1 GB of free disk space. You need the internet only for the installation.

Then open a terminal:

- **Windows:** Open the Start menu, type `cmd` and press Enter.
- **macOS:** Press `⌘ Space`, type `Terminal` and press Enter.
- **Linux:** Press `Ctrl Alt T`.

Type this command and press Enter:

```bash
node --version
```

The number must start with `v24` or higher.

## 2. Get the project

**With Git:** type these two commands.

```bash
git clone https://github.com/arbindpd96/arduino-robotics-simulator-lab.git
cd arduino-robotics-simulator-lab
```

**Without Git:** [download the ZIP file](https://github.com/arbindpd96/arduino-robotics-simulator-lab/archive/refs/heads/main.zip) and unpack it. Type `cd` and a space, drag the unpacked folder into the terminal, and press Enter.

## 3. Install the packages

```bash
npm ci
```

Wait until you see `added … packages`. You can ignore the lines with `warn deprecated`.

## 4. Start the app

```bash
npm run dev
```

Wait until you see `✓ Ready`. Then open **http://localhost:3000** in Chrome and click **Start lesson 1**.

Keep the terminal open while you use the app.

## Stop, start again and update

| You want to | Do this |
|---|---|
| Stop the app | Press `Ctrl C` in the terminal |
| Start it again | Open a terminal, go to the project folder with `cd`, and type `npm run dev` |
| Get the newest version | Stop the app. Type `git pull`, then `npm ci`, then `npm run dev` |

Your projects stay in the `data` folder on your computer. The app has no account.

## If something does not work

| You see | Do this |
|---|---|
| `node` or `npm` is not found or not recognized | Install Node.js. Then close the terminal and open a new one. |
| `npm.ps1 cannot be loaded` (Windows) | Use the program `cmd`, not PowerShell. |
| `Unsupported engine` | Your Node.js is too old. Install version 24 or later. |
| `npm ci` cannot find `package-lock.json`, or `npm` cannot find `package.json` | You are in the wrong folder. Use `cd` to go to the project folder. |
| `Port 3000 is in use` | Open the address that the terminal shows, for example http://localhost:3001. |
| The browser cannot open the page | Look at the terminal. The app must run and show `✓ Ready`. |

Tests run on macOS and Linux. A contributor did the install steps and lessons 1 and 2 on Windows 11. If you have a problem, write it in [Issues](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues).

## Optional: a second check of your sketch

The app can also check your sketch with a C++ compiler on your computer. It works without this compiler.

- **macOS:** `xcode-select --install`
- **Ubuntu or Debian:** `sudo apt install g++`

## Optional: send a sketch to a real Uno

Do the steps in [Send your sketch to a real Uno](../README.md#send-your-sketch-to-a-real-uno).
