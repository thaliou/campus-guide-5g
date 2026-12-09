package sn.campusguide.campus;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CampusServiceApplication {

	public static void main(String[] args) {
		SpringApplication.run(CampusServiceApplication.class, args);
	}

}
