# `pebble build` names the app file after this folder
app := "build/" + file_name(justfile_directory()) + ".pbw"

default:
    @just --list --unsorted

# Install the git hooks (prek) into the shared .git/config, so all worktrees use them
setup:
    prek install --scope repo --prepare-hooks

# Build for the Round 2 (gabbro) and the Time 2 (emery), in one app file
build:
    pebble build

# Build, then install on the Round 2's emulator; the Time 2's: just emulator emery
emulator platform="gabbro": build
    tools/emu-lock pebble install --emulator {{platform}}

# Build, then install on a paired phone: just phone 192.168.1.20
phone ip: build
    pebble install --phone {{ip}}

# Run the tests, after fetching the npm packages if they are missing: Node (test/*.test.*), then the C modules on this machine
test:
    [ -d node_modules ] || npm ci --ignore-scripts
    node --test
    tools/host-tests

# Play press sequence S1 on an emulator, log to <out>/logs: just emu-s1 build/s1 [emery]
emu-s1 out platform="gabbro":
    tools/emu-s1 {{out}} {{platform}}

# Build with demo habits, 60 to 1500 days of them, into build/demo.pbw; the normal app file is there again, or gone if that build fails
build-demo days="120":
    HABITY_DEMO_DAYS={{days}} pebble build
    mv {{quote(app)}} build/demo.pbw
    pebble build

# Replace the emulator's habits with demo habits: just emulator-demo [days [emery]]
emulator-demo days="120" platform="gabbro": (build-demo days)
    tools/emu-lock pebble install --emulator {{platform}} build/demo.pbw

# Replace the habits on the watch, all their days too, with demo habits: just phone-demo 192.168.1.20 [days]
phone-demo ip days="120": (build-demo days)
    pebble install --phone {{ip}} build/demo.pbw
