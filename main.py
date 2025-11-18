import google.generativeai as genai

# Konfigurasi API Key
genai.configure(api_key="AIzaSyCT8JDwQLQC12fkl6T1Xx_yZnsBpUmNxIg")  

# Pilih model
model = genai.GenerativeModel("models/gemini-2.5-flash")

def generate_text(prompt: str):
    response = model.generate_content(prompt)
    return response.text