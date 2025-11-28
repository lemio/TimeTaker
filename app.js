// TimeTaker - Talking Time Tracker

class TimeTaker {
    constructor() {
        // DOM Elements
        this.timerDisplay = document.getElementById('timer');
        this.statusDisplay = document.getElementById('status');
        this.startBtn = document.getElementById('startBtn');
        this.resetBtn = document.getElementById('resetBtn');
        this.thresholdSlider = document.getElementById('threshold');
        this.thresholdValue = document.getElementById('thresholdValue');
        this.meterBar = document.getElementById('meterBar');
        this.thresholdLine = document.getElementById('thresholdLine');

        // State
        this.isRunning = false;
        this.isTalking = false;
        this.talkingTime = 0; // in milliseconds
        this.threshold = 30;
        this.lastUpdateTime = null;

        // Audio
        this.audioContext = null;
        this.analyser = null;
        this.microphone = null;
        this.dataArray = null;

        // Bind events
        this.startBtn.addEventListener('click', () => this.toggle());
        this.resetBtn.addEventListener('click', () => this.reset());
        this.thresholdSlider.addEventListener('input', (e) => this.updateThreshold(e.target.value));

        // Initialize threshold display
        this.updateThreshold(this.threshold);
    }

    async toggle() {
        if (this.isRunning) {
            this.stop();
        } else {
            await this.start();
        }
    }

    async start() {
        try {
            // Clean up any existing audio context before creating a new one
            if (this.audioContext) {
                this.audioContext.close();
            }
            
            // Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // Set up audio analysis
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.microphone = this.audioContext.createMediaStreamSource(stream);
            
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;
            this.microphone.connect(this.analyser);
            
            const bufferLength = this.analyser.frequencyBinCount;
            this.dataArray = new Uint8Array(bufferLength);

            this.isRunning = true;
            this.lastUpdateTime = performance.now();
            this.startBtn.textContent = 'Stop';
            this.statusDisplay.textContent = 'Listening...';
            
            // Start the analysis loop
            this.analyze();
        } catch (error) {
            console.error('Error accessing microphone:', error);
            this.statusDisplay.textContent = 'Microphone access denied';
        }
    }

    stop() {
        this.isRunning = false;
        this.startBtn.textContent = 'Start';
        this.statusDisplay.textContent = 'Stopped';
        this.statusDisplay.classList.remove('talking');
        this.meterBar.style.width = '0%';

        // Clean up audio
        if (this.microphone) {
            this.microphone.disconnect();
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
    }

    reset() {
        this.talkingTime = 0;
        this.updateDisplay();
        if (!this.isRunning) {
            this.statusDisplay.textContent = 'Ready';
        }
    }

    updateThreshold(value) {
        this.threshold = parseInt(value);
        this.thresholdValue.textContent = this.threshold;
        this.thresholdLine.style.left = `${this.threshold}%`;
    }

    analyze() {
        if (!this.isRunning) return;

        // Get audio level
        this.analyser.getByteFrequencyData(this.dataArray);
        
        // Calculate average volume
        let sum = 0;
        for (let i = 0; i < this.dataArray.length; i++) {
            sum += this.dataArray[i];
        }
        const average = sum / this.dataArray.length;
        const normalizedLevel = (average / 255) * 100;

        // Update meter
        this.meterBar.style.width = `${normalizedLevel}%`;

        // Check if talking
        const currentTime = performance.now();
        const wasTalking = this.isTalking;
        this.isTalking = normalizedLevel > this.threshold;

        // Update talking time - only count time when talking
        if (this.isTalking) {
            if (wasTalking && this.lastUpdateTime) {
                // Only add time if we were already talking (not the first frame)
                const deltaTime = currentTime - this.lastUpdateTime;
                this.talkingTime += deltaTime;
                this.updateDisplay();
            }
            // Update lastUpdateTime when talking to track continuous speech
            this.lastUpdateTime = currentTime;
        } else {
            // Reset lastUpdateTime when not talking so we start fresh on next speech
            this.lastUpdateTime = null;
        }

        // Update status
        if (this.isTalking !== wasTalking) {
            if (this.isTalking) {
                this.statusDisplay.textContent = 'Talking...';
                this.statusDisplay.classList.add('talking');
                // Set lastUpdateTime at start of speech for next frame calculation
                this.lastUpdateTime = currentTime;
            } else {
                this.statusDisplay.textContent = 'Listening...';
                this.statusDisplay.classList.remove('talking');
            }
        }

        // Continue loop
        requestAnimationFrame(() => this.analyze());
    }

    updateDisplay() {
        const totalSeconds = Math.floor(this.talkingTime / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        this.timerDisplay.textContent = 
            `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new TimeTaker();
});

// Register service worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(registration => {
                console.log('ServiceWorker registered:', registration.scope);
            })
            .catch(error => {
                console.log('ServiceWorker registration failed:', error);
            });
    });
}
