import React, { useState, useRef, useEffect } from 'react';

const HealthChatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      text: "Hi! I'm CLINIQ+ Health Assistant 🩺. I'm here to help you with general health advice and information. How can I assist you today?",
      sender: 'bot',
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  // Health advice database
  const healthAdvice = {
    // Symptoms
    headache: {
      advice: "For headaches, try drinking water, getting rest, and applying a cold compress. If severe or persistent, consult a doctor.",
      suggestions: ["Stay hydrated", "Get adequate sleep", "Manage stress", "Avoid screen time"]
    },
    fever: {
      advice: "For fever, rest, drink fluids, and take fever reducers if needed. Seek medical attention if fever exceeds 103°F or persists.",
      suggestions: ["Rest and sleep", "Drink plenty of fluids", "Take paracetamol if needed", "Monitor temperature"]
    },
    cough: {
      advice: "For cough, stay hydrated, use honey, and consider a humidifier. See a doctor if it persists or includes blood.",
      suggestions: ["Drink warm water", "Use honey", "Avoid smoke", "Use a humidifier"]
    },
    "sore throat": {
      advice: "For sore throat, gargle with salt water, drink warm liquids, and rest your voice. See a doctor if severe.",
      suggestions: ["Gargle salt water", "Drink warm tea", "Rest your voice", "Use throat lozenges"]
    },
    "stomach pain": {
      advice: "For stomach pain, try rest, clear fluids, and avoid solid foods. Seek medical help if severe or persistent.",
      suggestions: ["Eat bland foods", "Stay hydrated", "Rest", "Avoid dairy and fatty foods"]
    },

    // General health topics
    diet: {
      advice: "A balanced diet includes fruits, vegetables, whole grains, lean proteins, and healthy fats. Limit processed foods and sugar.",
      suggestions: ["Eat 5-7 servings of fruits/vegetables daily", "Choose whole grains", "Include lean proteins", "Stay hydrated"]
    },
    exercise: {
      advice: "Aim for 150 minutes of moderate exercise weekly. Include cardio, strength training, and flexibility exercises.",
      suggestions: ["Walk 30 minutes daily", "Include strength training 2x/week", "Try yoga or stretching", "Take stairs when possible"]
    },
    sleep: {
      advice: "Adults need 7-9 hours of quality sleep. Maintain a regular schedule and create a relaxing bedtime routine.",
      suggestions: ["Go to bed at the same time", "Avoid screens before bed", "Keep room cool and dark", "Limit caffeine after 2 PM"]
    },
    stress: {
      advice: "Manage stress through relaxation techniques, exercise, adequate sleep, and seeking support when needed.",
      suggestions: ["Practice deep breathing", "Try meditation", "Exercise regularly", "Connect with friends/family"]
    },
    hydration: {
      advice: "Drink 8 glasses of water daily. Increase intake during exercise or hot weather. Monitor urine color for hydration status.",
      suggestions: ["Drink water regularly", "Eat water-rich foods", "Limit alcohol and caffeine", "Monitor urine color"]
    },

    // Prevention
    prevention: {
      advice: "Prevent illness through regular handwashing, vaccinations, healthy lifestyle, and regular check-ups.",
      suggestions: ["Wash hands frequently", "Get regular check-ups", "Stay up-to-date with vaccinations", "Maintain healthy habits"]
    },
    "mental health": {
      advice: "Mental health is as important as physical health. Practice self-care, seek support, and don't hesitate to get professional help.",
      suggestions: ["Practice mindfulness", "Stay connected with others", "Engage in hobbies", "Seek professional help if needed"]
    }
  };

  const quickSuggestions = [
    "What should I do for a headache?",
    "How can I improve my sleep?",
    "Tips for a healthy diet",
    "How to manage stress?",
    "Exercise recommendations",
    "What to do for a fever?",
    "How much water should I drink?",
    "Mental health tips"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const generateResponse = (userInput) => {
    const input = userInput.toLowerCase();
    
    // Check for specific health topics
    for (const [key, value] of Object.entries(healthAdvice)) {
      if (input.includes(key)) {
        return {
          text: value.advice,
          suggestions: value.suggestions
        };
      }
    }

    // Greeting responses
    if (input.includes('hello') || input.includes('hi') || input.includes('hey')) {
      return {
        text: "Hello! I'm here to help with your health questions. What would you like to know about?",
        suggestions: ["Diet tips", "Exercise advice", "Sleep hygiene", "Stress management"]
      };
    }

    // Thank you responses
    if (input.includes('thank') || input.includes('thanks')) {
      return {
        text: "You're welcome! Remember, I provide general health information only. For specific medical concerns, always consult with a healthcare professional. Is there anything else I can help you with?",
        suggestions: []
      };
    }

    // Emergency keywords
    if (input.includes('emergency') || input.includes('urgent') || input.includes('severe pain')) {
      return {
        text: "⚠️ For medical emergencies, please call emergency services immediately or visit the nearest emergency room. Don't delay seeking professional medical help for serious symptoms.",
        suggestions: ["Call emergency services", "Visit ER immediately", "Contact your doctor"]
      };
    }

    // Default response
    return {
      text: "I understand you're asking about health-related topics. While I can provide general health information, I recommend consulting with a healthcare professional for personalized advice. Could you be more specific about what you'd like to know?",
      suggestions: quickSuggestions.slice(0, 4)
    };
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage = {
      id: Date.now(),
      text: inputMessage,
      sender: 'user',
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsTyping(true);

    // Simulate typing delay
    setTimeout(() => {
      const response = generateResponse(inputMessage);
      const botMessage = {
        id: Date.now() + 1,
        text: response.text,
        sender: 'bot',
        timestamp: new Date(),
        suggestions: response.suggestions
      };

      setMessages(prev => [...prev, botMessage]);
      setIsTyping(false);
    }, 1000 + Math.random() * 1000);
  };

  const handleSuggestionClick = (suggestion) => {
    setInputMessage(suggestion);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <>
      {/* Chatbot Toggle Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`group relative bg-gradient-to-r from-primary-500 to-primary-600 text-white rounded-full p-4 shadow-2xl hover:shadow-3xl transform transition-all duration-300 ${
            isOpen ? 'rotate-45' : 'hover:scale-110'
          }`}
        >
          <div className="relative">
            <svg 
              className={`w-6 h-6 transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              {isOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              )}
            </svg>
            
            {/* Pulse animation when closed */}
            {!isOpen && (
              <div className="absolute inset-0 rounded-full bg-primary-400 animate-ping opacity-30"></div>
            )}
          </div>
          
          {/* Tooltip */}
          <div className="absolute bottom-full right-0 mb-2 px-3 py-1 bg-gray-800 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap pointer-events-none">
            Health Assistant
            <div className="absolute top-full right-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-800"></div>
          </div>
        </button>
      </div>

      {/* Chatbot Window */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 w-96 h-96 bg-white rounded-2xl shadow-2xl border border-gray-200 z-40 flex flex-col animate-fade-in">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary-500 to-primary-600 text-white p-4 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                  <span className="text-sm">🩺</span>
                </div>
                <div>
                  <h3 className="font-semibold">CLINIQ+ Health Assistant</h3>
                  <p className="text-xs text-primary-100">Always online • General advice only</p>
                </div>
              </div>
            </div>
          </div>

          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-xs lg:max-w-md ${
                  message.sender === 'user' 
                    ? 'bg-primary-500 text-white rounded-l-2xl rounded-tr-2xl' 
                    : 'bg-white text-gray-800 rounded-r-2xl rounded-tl-2xl shadow-sm border border-gray-200'
                } p-3`}>
                  <p className="text-sm">{message.text}</p>
                  <p className={`text-xs mt-1 ${
                    message.sender === 'user' ? 'text-primary-100' : 'text-gray-400'
                  }`}>
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  
                  {/* Suggestions */}
                  {message.suggestions && message.suggestions.length > 0 && (
                    <div className="mt-3 space-y-1">
                      <p className="text-xs text-gray-500 font-medium">Quick suggestions:</p>
                      {message.suggestions.map((suggestion, index) => (
                        <button
                          key={index}
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="block w-full text-left text-xs bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded-lg transition-colors duration-200"
                        >
                          • {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            
            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white text-gray-800 rounded-r-2xl rounded-tl-2xl shadow-sm border border-gray-200 p-3">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions */}
          {messages.length === 1 && (
            <div className="px-4 py-2 border-t border-gray-200 bg-white">
              <p className="text-xs text-gray-500 mb-2 font-medium">Try asking:</p>
              <div className="flex flex-wrap gap-1">
                {quickSuggestions.slice(0, 3).map((suggestion, index) => (
                  <button
                    key={index}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className="text-xs bg-primary-50 text-primary-600 px-2 py-1 rounded-full hover:bg-primary-100 transition-colors duration-200"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input Area */}
          <div className="p-4 border-t border-gray-200 bg-white rounded-b-2xl">
            <div className="flex space-x-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about your health..."
                className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim()}
                className="bg-primary-500 text-white rounded-xl px-4 py-2 hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
            
            {/* Disclaimer */}
            <p className="text-xs text-gray-400 mt-2 text-center">
              💡 For medical emergencies, contact emergency services immediately
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default HealthChatbot;
