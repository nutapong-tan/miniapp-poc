// @refresh reload
import { mount, StartClient } from "@solidjs/start/client/spa";

export default mount(() => <StartClient />, document.getElementById("app")!);
