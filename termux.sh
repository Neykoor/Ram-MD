set -e
cd "$(dirname "$0")"
pkg update -y
command -v node >/dev/null || pkg install -y nodejs-lts
pkg install -y ffmpeg python make clang pkg-config
export GYP_DEFINES="android_ndk_path=''"
npm install
node -e "import('sharp').then(() => console.log('sharp: OK')).catch(e => console.log('sharp: no disponible -', e.message))"
node -e "import('infinitysqlite').then(() => console.log('infinitysqlite: OK')).catch(e => console.log('infinitysqlite: no disponible -', e.message))"
echo "Listo. Inicia el bot con: npm start"
