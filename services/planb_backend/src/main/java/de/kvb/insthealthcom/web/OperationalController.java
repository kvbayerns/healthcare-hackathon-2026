package de.kvb.insthealthcom.web;

import org.springframework.boot.health.actuate.endpoint.HealthDescriptor;
import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.boot.health.contributor.Status;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;

import java.util.List;
import java.util.Map;

@Controller
public class OperationalController {
    private final HealthEndpoint health;
    public OperationalController(HealthEndpoint health) { this.health = health; }

    @GetMapping(value = "/q/openapi", produces = MediaType.APPLICATION_JSON_VALUE)
    @ResponseBody
    public ClassPathResource openapi() { return new ClassPathResource("contracts/server.json"); }

    @GetMapping({"/q/swagger-ui", "/q/swagger-ui/"})
    public String swagger() { return "redirect:/webjars/swagger-ui/5.36.0/index.html?url=/q/openapi"; }

    @GetMapping({"/q/health", "/q/health/ready"})
    @ResponseBody
    public ResponseEntity<Map<String, Object>> ready() {
        HealthDescriptor result = health.health();
        boolean up = Status.UP.equals(result.getStatus());
        return ResponseEntity.status(up ? 200 : 503).body(Map.of("status", up ? "UP" : "DOWN", "checks", List.of()));
    }

    @GetMapping("/q/health/live")
    @ResponseBody
    public Map<String, Object> live() { return Map.of("status", "UP", "checks", List.of(Map.of("name", "alive", "status", "UP"))); }

    @GetMapping({"/app/", "/praxis/", "/praxis-v2/", "/v2/"})
    public String directory(jakarta.servlet.http.HttpServletRequest request) {
        return "forward:" + request.getRequestURI() + "index.html";
    }
}
