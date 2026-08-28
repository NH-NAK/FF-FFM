import sys
import json
import plistlib

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Missing file path argument"}))
        return

    file_path = sys.argv[1]
    try:
        with open(file_path, 'rb') as f:
            data = f.read()
        
        # Check signature (first 10 bytes)
        signature = data[:10]
        if b"3105PATCH" not in signature:
            print(json.dumps({"error": "Invalid file signature. Not a .3105 patch file."}))
            return
            
        # Strip header and parse binary plist
        plist_data = data[10:]
        plist = plistlib.loads(plist_data)
        
        package_id = plist.get("packageID", "")
        is_protected = plist.get("isPasswordProtected", False)
        
        # Security scan logic
        security_status = "Safe"
        security_message = "គោលដៅមានសុវត្ថិភាព (Safe Target)"
        
        if is_protected:
            security_status = "Protected"
            security_message = "កញ្ចប់ត្រូវបានការពារដោយលេខសម្ងាត់ (Password Protected)"
        elif not package_id:
            security_status = "Warning"
            security_message = "រកមិនឃើញគោលដៅបញ្ជូន (Missing Target ID)"
        elif package_id.startswith("com.apple."):
            security_status = "Warning"
            security_message = "គោលដៅប្រព័ន្ធ Apple (iOS System Target - High Risk)"
        elif "." not in package_id:
            security_status = "Warning"
            security_message = "ទម្រង់គោលដៅមិនប្រក្រតី (Invalid Bundle ID Format)"
            
        # Extract basic metadata
        metadata = {
            "schemaVersion": plist.get("schemaVersion", 1),
            "packageID": package_id,
            "isPasswordProtected": is_protected,
            "payloadLength": len(plist.get("encryptedPayload", b"")),
            "securityStatus": security_status,
            "securityMessage": security_message
        }
        print(json.dumps(metadata))
    except Exception as e:
        print(json.dumps({"error": str(e)}))

if __name__ == "__main__":
    main()
