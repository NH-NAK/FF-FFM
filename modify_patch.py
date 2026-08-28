import sys
import json
import plistlib

def main():
    if len(sys.argv) < 3:
        print(json.dumps({"error": "Missing arguments. Usage: modify_patch.py <file_path> <new_package_id>"}))
        return

    file_path = sys.argv[1]
    new_package_id = sys.argv[2]

    try:
        # Read the file
        with open(file_path, 'rb') as f:
            data = f.read()

        # Check signature (first 10 bytes)
        signature = data[:10]
        if b"3105PATCH" not in signature:
            print(json.dumps({"error": "Invalid file signature. Not a .3105 patch file."}))
            return

        # Parse plist
        plist_data = data[10:]
        plist = plistlib.loads(plist_data)

        # Modify metadata
        plist['packageID'] = new_package_id

        # Write plist back to bytes
        new_plist_data = plistlib.dumps(plist)

        # Assemble new file with header
        new_file_data = b"3105PATCH\0" + new_plist_data

        # Save back to file
        with open(file_path, 'wb') as f:
            f.write(new_file_data)

        print(json.dumps({"success": True, "packageID": new_package_id}))
    except Exception as e:
        print(json.dumps({"error": str(e)}))

if __name__ == "__main__":
    main()
