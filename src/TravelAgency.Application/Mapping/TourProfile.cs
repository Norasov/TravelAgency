using AutoMapper;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class TourProfile : Profile
{
    public TourProfile()
    {
        CreateMap<CreateTourDto, Tour>(MemberList.Source);
        CreateMap<UpdateTourDto, Tour>(MemberList.Source);
        CreateMap<Tour, TourDto>()
            .ForMember(d => d.DestinationName, o => o.MapFrom(s => s.Destination!.Name))
            .ForMember(d => d.CountryName, o => o.MapFrom(s => s.Destination!.Country!.Name))
            .ForMember(d => d.HotelName, o => o.MapFrom(s => s.Hotel!.Name))
            .ForMember(d => d.HotelStars, o => o.MapFrom(s => s.Hotel!.Stars))
            .ForMember(d => d.PriceFrom, o => o.Ignore())
            .ForMember(d => d.NearestDepartures, o => o.Ignore());
        CreateMap<Tour, TourListItemDto>()
            .ForMember(d => d.DestinationName, o => o.MapFrom(s => s.Destination!.Name))
            .ForMember(d => d.CountryName, o => o.MapFrom(s => s.Destination!.Country!.Name))
            .ForMember(d => d.HotelName, o => o.MapFrom(s => s.Hotel!.Name))
            .ForMember(d => d.HotelStars, o => o.MapFrom(s => s.Hotel!.Stars))
            .ForMember(d => d.PriceFrom, o => o.Ignore())
            .ForMember(d => d.NearestDeparture, o => o.Ignore());
    }
}
