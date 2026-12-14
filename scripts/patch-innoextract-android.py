#!/usr/bin/env python3
"""Patch the upstream Android InnoExtract project for Inno Setup 6.4.2.

The patch keeps upstream UI/service code intact, adds the 6.4.2 header field,
and fixes JNI input paths so a ContentResolver file descriptor is opened via
/proc/self/fd/N. No Serato code or assets are copied into the app.
"""
from pathlib import Path
import argparse

def replace_once(path: Path, old: str, new: str, label: str) -> None:
    data = path.read_text(encoding="utf-8")
    count = data.count(old)
    if count != 1:
        raise RuntimeError(f"{label}: expected exactly one match, found {count} in {path}")
    path.write_text(data.replace(old, new, 1), encoding="utf-8")

def replace_n(path: Path, old: str, new: str, expected: int, label: str) -> None:
    data = path.read_text(encoding="utf-8")
    count = data.count(old)
    if count != expected:
        raise RuntimeError(f"{label}: expected {expected} matches, found {count} in {path}")
    path.write_text(data.replace(old, new), encoding="utf-8")

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True, type=Path)
    root = ap.parse_args().root.resolve()
    service = root / "Service"
    app = root / "App"
    native = service / "jni" / "innoextract"

    required = [
        native / "Android.mk",
        native / "native_interface.cpp",
        native / "src/setup/header.cpp",
        native / "src/setup/header.hpp",
        native / "src/setup/version.cpp",
        app / "build.gradle",
        app / "res/values/strings.xml",
        service / "build.gradle",
    ]
    missing = [str(p) for p in required if not p.is_file()]
    if missing:
        raise RuntimeError("The Android extractor source tree is incomplete: " + ", ".join(missing))

    # Inno Setup 6.4.2 added CloseApplicationsFilterExcludes to the setup header.
    replace_once(
        native / "src/setup/header.hpp",
        "\tstd::string architectures_installed_in_64bit_mode_expr;\n",
        "\tstd::string architectures_installed_in_64bit_mode_expr;\n"
        "\tstd::string close_applications_filter_excludes;\n",
        "add 6.4.2 header field",
    )
    replace_once(
        native / "src/setup/header.cpp",
        "\tif(version >= INNO_VERSION(6, 3, 0)) {\n"
        "\t\t// Valid architectures: 'Unknown', 'x86', 'x64', 'Arm32', 'Arm64'\n"
        "\t\tis >> util::binary_string(architectures_allowed_expr);\n"
        "\t\tis >> util::binary_string(architectures_installed_in_64bit_mode_expr);\n"
        "\t}\n"
        "\tif(version >= INNO_VERSION(5, 2, 5)) {",
        "\tif(version >= INNO_VERSION(6, 3, 0)) {\n"
        "\t\t// Valid architectures: 'Unknown', 'x86', 'x64', 'Arm32', 'Arm64'\n"
        "\t\tis >> util::binary_string(architectures_allowed_expr);\n"
        "\t\tis >> util::binary_string(architectures_installed_in_64bit_mode_expr);\n"
        "\t}\n"
        "\tif(version >= INNO_VERSION(6, 4, 2)) {\n"
        "\t\tis >> util::binary_string(close_applications_filter_excludes);\n"
        "\t} else {\n"
        "\t\tclose_applications_filter_excludes.clear();\n"
        "\t}\n"
        "\tif(version >= INNO_VERSION(5, 2, 5)) {",
        "parse Inno 6.4.2 setup header",
    )
    replace_once(
        native / "src/setup/header.cpp",
        "\tutil::to_utf8(changes_associations, codepage);\n",
        "\tutil::to_utf8(changes_associations, codepage);\n"
        "\tutil::to_utf8(close_applications_filter_excludes, codepage);\n",
        "decode 6.4.2 header field",
    )
    replace_once(
        native / "src/setup/version.cpp",
        "\t{ \"Inno Setup Setup Data (6.4.0.1)\",        /* 6.4.0 */ INNO_VERSION_EXT(6, 4,  0, 1), version::Unicode },\n",
        "\t{ \"Inno Setup Setup Data (6.4.0.1)\",        /* 6.4.0 */ INNO_VERSION_EXT(6, 4,  0, 1), version::Unicode },\n"
        "\t{ \"Inno Setup Setup Data (6.4.2)\",                      INNO_VERSION_EXT(6, 4,  2, 0), version::Unicode },\n",
        "recognise Inno Setup 6.4.2",
    )

    # Android receives an open ParcelFileDescriptor from the document picker.
    # Pass a real procfs path to innoextract; a bare decimal fd is not a filename.
    replace_n(
        native / "native_interface.cpp",
        "std::string fdStr = std::to_string(fd);",
        "std::string fdStr = std::to_string(fd);\n"
        "  std::string fdPath = \"/proc/self/fd/\" + fdStr;",
        2,
        "create Android file-descriptor paths",
    )
    replace_n(
        native / "native_interface.cpp",
        "args[2] = (char *) fdStr.c_str();",
        "args[2] = (char *) fdPath.c_str();",
        2,
        "pass Android file-descriptor paths",
    )

    # The Android.mk list in the upstream 1.8-era port predates newer crypto
    # sources used by the 6.4+ password/hash code. Build those units as well.
    replace_once(
        native / "Android.mk",
        "LOCAL_CPP_FEATURES := exceptions rtti\n",
        "LOCAL_CPP_FEATURES := exceptions rtti\nLOCAL_CPPFLAGS += -std=c++17\n",
        "enable modern C++ on Android",
    )
    replace_once(
        native / "Android.mk",
        "\t\t\t\t\t$(SRC_DIR)/crypto/adler32.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/checksum.cpp \\\n",
        "\t\t\t\t\t$(SRC_DIR)/crypto/adler32.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/arc4.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/checksum.cpp \\\n",
        "include decryption crypto source",
    )
    replace_once(
        native / "Android.mk",
        "\t\t\t\t\t$(SRC_DIR)/crypto/md5.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/sha1.cpp \\\n",
        "\t\t\t\t\t$(SRC_DIR)/crypto/md5.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/pbkdf2.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/sha1.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/sha256.cpp \\\n"
        "\t\t\t\t\t$(SRC_DIR)/crypto/xchacha20.cpp \\\n",
        "include modern crypto sources",
    )

    # Give the extracted utility its own Android application ID and branding.
    replace_once(
        app / "build.gradle",
        'project.ext.version = "4.1.0-beta1"',
        'project.ext.version = "1.0.0"',
        "set extractor app version",
    )
    replace_once(
        app / "build.gradle",
        "    defaultConfig {\n",
        "    defaultConfig {\n        applicationId \"com.looproom.installerextractor\"\n",
        "give extractor a separate Android package ID",
    )
    replace_once(
        app / "res/values/strings.xml",
        "<string name=\"app_name\">Inno Setup Extractor</string>",
        "<string name=\"app_name\">LOOP ROOM Installer Extractor</string>",
        "brand extractor app",
    )
    replace_once(
        service / "build.gradle",
        "android {\n    compileSdkVersion 34",
        'android {\n    ndkVersion "25.2.9519653"\n    compileSdkVersion 34',
        "pin Android NDK",
    )

    # Sanity-check the important patched source markers before Gradle is run.
    checks = {
        "version recogniser": 'Inno Setup Setup Data (6.4.2)' in (native / "src/setup/version.cpp").read_text(),
        "header skip": "close_applications_filter_excludes" in (native / "src/setup/header.cpp").read_text(),
        "JNI fd path": native_interface_has_fd_path(native / "native_interface.cpp"),
        "crypto source list": "crypto/xchacha20.cpp" in (native / "Android.mk").read_text(),
        "app id": 'com.looproom.installerextractor' in (app / "build.gradle").read_text(),
    }
    failed = [name for name, ok in checks.items() if not ok]
    if failed:
        raise RuntimeError("Post-patch checks failed: " + ", ".join(failed))

    print("Patched Android InnoExtract for Inno Setup 6.4.2.")
    print("Validated: " + ", ".join(checks.keys()))

def native_interface_has_fd_path(path: Path) -> bool:
    data = path.read_text(encoding="utf-8")
    return data.count('std::string fdPath = "/proc/self/fd/" + fdStr;') == 2 and data.count("args[2] = (char *) fdPath.c_str();") == 2

if __name__ == "__main__":
    main()
