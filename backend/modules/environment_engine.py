"""
Module 3: Environment Engine
Converts raw sensor values into normalised 0–100 scores for
noise quality and system activity.
"""


class EnvironmentEngine:
    # Ideal brightness range (lux approximation via pixel value)
    BRIGHTNESS_MIN = 60    # too dark
    BRIGHTNESS_MAX = 200   # too bright / glare

    # Noise: anything above this threshold is considered disruptive
    NOISE_THRESHOLD = 45   # out of 100

    def compute_brightness_score(self, brightness_value: float) -> float:
        """
        Maps raw mean pixel brightness (0–255) to a 0–100 quality score.
        Peak score at ideal midpoint (~130), falls off toward extremes.
        """
        ideal = (self.BRIGHTNESS_MIN + self.BRIGHTNESS_MAX) / 2.0
        deviation = abs(brightness_value - ideal)
        max_deviation = max(ideal - 0, 255 - ideal)
        score = max(0.0, 100.0 - (deviation / max_deviation) * 100.0)
        return round(score, 2)

    def compute_noise_score(self, noise_level: float) -> float:
        """
        Maps raw noise level (0–100) to a study-quality score.
        0 noise → 100, above threshold → linearly drops to 0.
        """
        if noise_level <= self.NOISE_THRESHOLD:
            score = 100.0 - (noise_level / self.NOISE_THRESHOLD) * 40.0
        else:
            overage = noise_level - self.NOISE_THRESHOLD
            score = max(0.0, 60.0 - (overage / (100 - self.NOISE_THRESHOLD)) * 60.0)
        return round(score, 2)

    def compute_activity_score(self, cpu_usage: float, battery_level: float) -> float:
        """
        Study activity score: moderate CPU usage is expected (not idle, not maxed).
        Battery draining is a proxy for active device use.
        cpu_usage: 0–100 percent.
        battery_level: 0–100 percent (used for penalty if very low).
        """
        # Moderate CPU (10–60%) is the sweet spot for studying
        if 10 <= cpu_usage <= 60:
            cpu_score = 100.0
        elif cpu_usage < 10:
            cpu_score = max(0.0, (cpu_usage / 10.0) * 100.0)
        else:
            overage = cpu_usage - 60
            cpu_score = max(0.0, 100.0 - (overage / 40.0) * 100.0)

        # Small penalty for very low battery (< 10%)
        battery_penalty = max(0.0, (10 - battery_level) * 2) if battery_level < 10 else 0.0
        score = max(0.0, cpu_score - battery_penalty)
        return round(score, 2)

    def process(self, sensor_data: dict) -> dict:
        brightness_score = self.compute_brightness_score(sensor_data.get("brightness", 128))
        noise_score      = self.compute_noise_score(sensor_data.get("noise_level", 20))
        activity_score   = self.compute_activity_score(
            sensor_data.get("cpu_usage", 30),
            sensor_data.get("battery_level", 100),
        )
        return {
            "brightness_score": brightness_score,
            "noise_score": noise_score,
            "activity_score": activity_score,
            "raw_brightness": round(sensor_data.get("brightness", 128), 2),
            "raw_noise": round(sensor_data.get("noise_level", 20), 2),
            "raw_cpu": round(sensor_data.get("cpu_usage", 30), 2),
        }
