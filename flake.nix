{
  description = "Bitwarden Secrets desktop GUI (Fresh + deno desktop)";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
    nix-filter.url = "github:numtide/nix-filter";
  };

  outputs = {
    self,
    nixpkgs,
    flake-utils,
    nix-filter,
  }:
    flake-utils.lib.eachDefaultSystem (system: let
      # nixpkgs only ships deno 2.8.x, but `deno desktop` is a 2.9+
      # subcommand. Overlay a 2.9 release from the upstream GitHub
      # release artifacts.
      pkgs = import nixpkgs {
        inherit system;
        overlays = [
          (final: prev: {
            deno = final.callPackage (
              {
                fetchurl,
                stdenv,
                unzip,
                autoPatchelfHook,
                lib,
                makeWrapper,
                gcc,
              }: let
                # deno's prebuilt Linux binary links against libgcc_s and
                # glibc, neither of which are in the standard `stdenv.cc`
                # closure. Pin them so `autoPatchelfHook` can resolve them.
                linuxLibs = [stdenv.cc.cc.lib];
              in let
                url =
                  if stdenv.hostPlatform.isLinux && stdenv.hostPlatform.isx86_64
                  then "https://github.com/denoland/deno/releases/download/v2.9.0/deno-x86_64-unknown-linux-gnu.zip"
                  else if stdenv.hostPlatform.isLinux && stdenv.hostPlatform.isAarch64
                  then "https://github.com/denoland/deno/releases/download/v2.9.0/deno-aarch64-unknown-linux-gnu.zip"
                  else if stdenv.hostPlatform.isDarwin && stdenv.hostPlatform.isx86_64
                  then "https://github.com/denoland/deno/releases/download/v2.9.0/deno-x86_64-apple-darwin.zip"
                  else if stdenv.hostPlatform.isDarwin && stdenv.hostPlatform.isAarch64
                  then "https://github.com/denoland/deno/releases/download/v2.9.0/deno-aarch64-apple-darwin.zip"
                  else throw "deno 2.9 overlay: unsupported platform ${stdenv.hostPlatform.system}";
              in
                stdenv.mkDerivation {
                  pname = "deno";
                  version = "2.9.0";

                  src = fetchurl {
                    url = url;
                    sha256 =
                      if stdenv.hostPlatform.isLinux && stdenv.hostPlatform.isx86_64
                      then "sha256-lsnHP8BepXYDvCjYBx1B6GG9QLzyqfhJ3Vlp7RoshJg="
                      else if stdenv.hostPlatform.isLinux && stdenv.hostPlatform.isAarch64
                      then lib.fakeSha256
                      else if stdenv.hostPlatform.isDarwin && stdenv.hostPlatform.isx86_64
                      then lib.fakeSha256
                      else if stdenv.hostPlatform.isDarwin && stdenv.hostPlatform.isAarch64
                      then lib.fakeSha256
                      else throw "deno 2.9 overlay: unsupported platform ${stdenv.hostPlatform.system}";
                  };

                  nativeBuildInputs = [unzip] ++ lib.optionals stdenv.hostPlatform.isLinux ([autoPatchelfHook] ++ linuxLibs);

                  dontConfigure = true;
                  dontBuild = true;

                  unpackPhase = ''
                    runHook preUnpack
                    unzip $src
                    runHook postUnpack
                  '';

                  installPhase = ''
                    runHook preInstall
                    install -Dm755 deno $out/bin/deno
                    runHook postInstall
                  '';

                  meta = with lib; {
                    description = "A modern runtime for JavaScript and TypeScript";
                    homepage = "https://deno.land";
                    license = licenses.mit;
                  };
                }
            ) {};
          })
        ];
      };

      # Pre-populate Deno's cache directory on the local host (where
      # DNS works) and ship the cache as a path input to the
      # downstream build derivation. The Nix sandbox has no DNS, so
      # any Deno fetch would otherwise fail with "Temporary failure
      # in name resolution". Remote builders (nixbuild.net) can't
      # reach registry.npmjs.org either.
      #
      # We use `deno cache` (not --reload) so deno only fetches
      # what's missing; JSR manifests cached locally are reused.
      # The cache is built once and re-hashed into the store on
      # every change to `deno.json` / `deno.lock` / gui sources.
      denoCache =
        pkgs.stdenv.mkDerivation
        {
          pname = "bw-secrets-gui-deno-cache";
          version = "0.1.0";
          src = nix-filter.lib {
            root = ./../.;
            include = [
              "gui"
              "languages/js/sdk-client"
              "languages/js/wasm"
            ];
            name = "repo";
          };
          nativeBuildInputs = [pkgs.deno];
          dontConfigure = true;

          # Network access is required because Deno always
          # re-fetches JSR package manifests (meta.json) even when
          # the package itself is cached. This build derives the
          # trusted-host-side bootstrap cache, so reading from
          # network here is the same trust model as a `npm install`
          # or `cargo fetch` step.
          __noChroot = true;

          buildPhase = ''
            runHook preBuild
            export DENO_DIR="$TMPDIR/.deno"
            mkdir -p "$DENO_DIR"
            # After the nix-filter src is unpacked, the working
            # dir is `repo/` (the configured `name = "repo"`),
            # with `gui/`, `languages/`, ... laid out under it.
            cd gui
            deno cache main.ts dev.ts 2>&1 | tail -30
            cd "$TMPDIR"
            runHook postBuild
          '';

          installPhase = ''
            runHook preInstall
            cp -R "$TMPDIR/.deno" "$out"
            runHook postInstall
          '';
        };
    in {
      packages.default = pkgs.stdenv.mkDerivation {
        pname = "bw-secrets-gui-raw";
        version = "0.1.0";

        # The GUI imports from the parent repo (`@bitwarden/sdk-client`
        # and `@bitwarden/sdk-wasm` point at `../languages/js/...`).
        # Pull the relevant sibling directories in alongside the gui
        # source so the relative imports resolve in the Nix sandbox.
        src = nix-filter.lib {
          root = ./../.;
          include = [
            "gui"
            "languages/js/sdk-client"
            "languages/js/wasm"
          ];
          name = "repo";
        };

        # The filtered source has the gui/ tree at <sourceRoot>/gui/.
        sourceRoot = "repo/gui";

        nativeBuildInputs = with pkgs; [
          deno
          git
          bash
          unzip
        ];

        dontConfigure = true;

        buildPhase = ''
          runHook preBuild

          # Copy the prepopulated cache from the (read-only) Nix
          # store into a writable TMPDIR. Deno treats the cache as
          # a mutable state directory (writes *.tmp files, sqlite
          # WAL journals, v8 code cache, etc.) and would otherwise
          # fail with EACCES on /nix/store paths.
          export DENO_DIR="$TMPDIR/deno-cache"
          cp -R "${denoCache}" "$DENO_DIR"
          chmod -R u+w "$DENO_DIR"

          # `deno task build` produces _fresh/ which `deno desktop` embeds.
          # Run the inner `deno` invocations through a shell so `deno task`'s
          # argument parser doesn't try to interpret `deno desktop .` as
          # `deno run ./desktop`.
          ${pkgs.bash}/bin/sh -c 'deno task build'

          # The sibling `../languages/js/sdk-client/src/lib.ts` uses
          # extensionless relative imports (Deno "sloppy" mode) that the
          # type-checker inside `deno desktop` rejects, and the
          # `../languages/js/wasm/index.js` references wasm artifacts that
          # haven't been built in this checkout. Skip type-checking for
          # the desktop bundle; runtime imports still work.
          #
          # `--backend cef` selects the self-contained bundled-Chromium
          # backend, so the resulting binary doesn't need libwebkit2gtk
          # on the host. Pass it explicitly because the default
          # (`webview`) is not what we want on Linux/NixOS.
          ${pkgs.bash}/bin/sh -c 'deno desktop --no-check --backend cef .'

          runHook postBuild
        '';

        installPhase = ''
          runHook preInstall

          mkdir -p "$out"
          if [ ! -d gui ]; then
            echo "deno desktop did not produce a gui/ directory" >&2
            ls -la
            exit 1
          fi
          cp -R gui "$out/gui"

          runHook postInstall
        '';

        meta = with pkgs.lib; {
          description = "Bitwarden Secrets desktop GUI (raw bundle)";
          license = pkgs.lib.licenses.gpl3Plus;
        };
      };

      packages.wrapped = let
        rawBundle = self.packages.${system}.default;
        # CEF / Chromium runtime deps that the bundled `laufey` and
        # `chrome-sandbox` binaries link against. Verified by running
        # `ldd` against the packaged `laufey` after a build and adding
        # any `not found` entries to this list.
        cefDeps = with pkgs; [
          # X11 / GL stack
          xorg.libX11
          xorg.libXcomposite
          xorg.libXdamage
          xorg.libXext
          xorg.libXfixes
          xorg.libXrandr
          xorg.libXi
          xorg.libXrender
          xorg.libXtst
          xorg.libxcb
          libxkbcommon
          xorg.libxshmfence
          libdrm
          mesa
          libgbm
          # GTK / accessibility
          gtk3
          glib
          pango
          cairo
          atk
          at-spi2-core
          # udev → libudev.so.1 (Chromium input/udev probes)
          udev
          # System services
          alsa-lib
          cups
          dbus
          # NSS / TLS
          nspr
          nss
          # Text rendering + images
          expat
          fontconfig
          freetype
          libpng
          gdk-pixbuf
          # libstdc++ / glibc / libgcc_s for the ELF link
          stdenv.cc.cc.lib
        ];
      in
        if pkgs.stdenv.hostPlatform.isLinux
        then
          pkgs.buildFHSEnv {
            pname = "bw-secrets-gui";
            version = "0.1.0";

            # The CEF bundle (libcef.so, chrome-sandbox, locales/, …)
            # and the deno runtime live in the raw derivation.
            targetPkgs = p: [rawBundle] ++ cefDeps;

            runScript = "${rawBundle}/gui/gui";

            meta = with pkgs.lib; {
              description = "Bitwarden Secrets desktop GUI (FHS-wrapped bundle)";
              license = pkgs.lib.licenses.gpl3Plus;
              platforms = [
                "x86_64-linux"
                "aarch64-linux"
              ];
            };
          }
        else
          pkgs.stdenv.mkDerivation {
            pname = "bw-secrets-gui";
            version = "0.1.0";
            dontUnpack = true;
            dontConfigure = true;
            dontBuild = true;
            nativeBuildInputs = [pkgs.makeWrapper];
            buildCommand = ''
              mkdir -p "$out/bin"
              makeWrapper ${rawBundle}/gui/gui "$out/bin/bw-secrets-gui"
            '';
            meta = with pkgs.lib; {
              description = "Bitwarden Secrets desktop GUI (macOS bundle)";
              license = pkgs.lib.licenses.gpl3Plus;
              platforms = ["x86_64-darwin" "aarch64-darwin"];
            };
          };

      devShells.default = pkgs.mkShell {
        description = "Bitwarden Secrets GUI dev shell";
        packages = with pkgs; [
          deno
          git
        ];
        shellHook = ''
          echo "Bitwarden Secrets GUI"
          echo "  deno --version: $(deno --version | head -n1)"
          echo
          echo "Tasks:"
          echo "  deno task dev      run Fresh dev server"
          echo "  deno task build    build _fresh/"
          echo "  deno task desktop  compile desktop binary (Deno >= 2.9)"
        '';
      };

      formatter = pkgs.alejandra;
    });
}
